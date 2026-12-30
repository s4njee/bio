import { type Recorded, CommandBus } from '../../src/commands/bus';
import type { CameraMove } from '../../src/commands/types';
import { findEntry, loadEntry } from '../../src/data/library';
import {
  activeObject,
  DEFAULT_VIEW,
  type CrystalObject,
  type ObjectView,
} from '../../src/model/types';

export const crystalOf = (id: string) => loadEntry(findEntry(id)!);

export async function objectOf(id: string, view: Partial<ObjectView> = {}): Promise<CrystalObject> {
  return {
    name: id,
    source: { kind: 'library', id },
    crystal: await crystalOf(id),
    view: { ...DEFAULT_VIEW, ...view },
  };
}

/** A command line without a window around it. */
export function makeBus(files: Record<string, string> = {}) {
  const said: string[] = [];
  const errors: string[] = [];
  const moves: CameraMove[] = [];
  const shown: string[] = [];
  const bus = new CommandBus(
    {
      camera: () => ({ rotation: [0, 0, 0, 1], offset: [0, 0, 0], height: 20 }),
      file: (name) => files[name],
      show: (what, detail) => void shown.push(detail ? `${what} ${detail}` : what),
      picture: () => Promise.resolve('Saved'),
    },
    {
      onModel: () => {},
      onCamera: (move) => void moves.push(move),
      onLog: ({ kind, text }) => void (kind === 'error' ? errors : said).push(text),
      onPending: () => {},
      onHistory: () => {},
    },
  );
  return {
    bus,
    said,
    errors,
    moves,
    shown,
    object: () => activeObject(bus.model)!,
    record: (texts: readonly string[]) => texts.map((text): Recorded => ({ text })),
  };
}
