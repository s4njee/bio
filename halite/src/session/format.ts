import type { Recorded } from '../commands/bus';
import type { SavedCamera } from '../model/types';

/** Everything that is needed to see the same again. */
export interface Session {
  readonly commands: readonly Recorded[];
  readonly camera: SavedCamera | null;
  /** Texts of files that were opened from the computer. Links leave them out. */
  readonly files: Readonly<Record<string, string>>;
}

export class SessionError extends Error {}

const VERSION = 1;

interface Stored {
  readonly halite: number;
  readonly commands: readonly (string | readonly [string, SavedCamera])[];
  readonly camera: SavedCamera | null;
  readonly files?: Readonly<Record<string, string>>;
}

const round = (camera: SavedCamera): SavedCamera => {
  const short = (x: number) => Math.round(x * 1e4) / 1e4;
  return {
    rotation: camera.rotation.map(short) as unknown as SavedCamera['rotation'],
    offset: camera.offset.map(short) as unknown as SavedCamera['offset'],
    height: short(camera.height),
  };
};

export function toText({ commands, camera, files }: Session): string {
  const stored: Stored = {
    halite: VERSION,
    commands: commands.map((one) => (one.camera ? [one.text, round(one.camera)] : one.text)),
    camera: camera && round(camera),
    ...(Object.keys(files).length > 0 ? { files } : {}),
  };
  return JSON.stringify(stored);
}

const isNumbers = (value: unknown, n: number): boolean =>
  Array.isArray(value) &&
  value.length === n &&
  value.every((x) => typeof x === 'number' && Number.isFinite(x));

const isCamera = (value: unknown): value is SavedCamera => {
  const camera = value as SavedCamera | null;
  return (
    !!camera && isNumbers(camera.rotation, 4) && isNumbers(camera.offset, 3) && camera.height > 0
  );
};

/** Reads what `toText` wrote. Links and files can be from anyone, so nothing is taken on trust. */
export function fromText(text: string): Session {
  let stored: Partial<Stored>;
  try {
    stored = JSON.parse(text) as Partial<Stored>;
  } catch {
    throw new SessionError('This isn’t a Halite session, or a part of it is missing.');
  }
  if (typeof stored?.halite !== 'number' || !Array.isArray(stored.commands)) {
    throw new SessionError('This isn’t a Halite session.');
  }
  if (stored.halite > VERSION) {
    throw new SessionError('This session is from a newer Halite. Reload the page to update.');
  }
  const commands = stored.commands.slice(0, 2000).map((one: unknown): Recorded => {
    if (typeof one === 'string') return { text: one };
    if (Array.isArray(one) && typeof one[0] === 'string') {
      return isCamera(one[1]) ? { text: one[0], camera: one[1] } : { text: one[0] };
    }
    throw new SessionError('A command in this session can’t be read.');
  });
  const files = Object.fromEntries(
    Object.entries(stored.files ?? {}).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
  return { commands, camera: isCamera(stored.camera) ? stored.camera : null, files };
}

async function through(
  bytes: Uint8Array<ArrayBuffer>,
  stream: GenericTransformStream,
): Promise<Uint8Array> {
  const out = new Blob([bytes])
    .stream()
    .pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Packs text so that it can go in an address. */
export async function pack(text: string): Promise<string> {
  const bytes = await through(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function unpack(packed: string): Promise<string> {
  try {
    const binary = atob(packed.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw')));
  } catch {
    throw new SessionError('This link is incomplete. Ask for it again.');
  }
}

/** What an address asks for: a structure by its name, a tour, or a whole session. */
export type Asked =
  | { readonly kind: 'structure'; readonly name: string }
  | { readonly kind: 'tour'; readonly name: string }
  | { readonly kind: 'session'; readonly packed: string };

export function readAddress(hash: string): Asked | null {
  const text = decodeURIComponent(hash.replace(/^#\/?/, ''));
  if (!text) return null;
  if (text.startsWith('s=')) return { kind: 'session', packed: text.slice(2) };
  if (text.startsWith('tour/')) return { kind: 'tour', name: text.slice(5) };
  return /^[\w -]{1,60}$/.test(text) ? { kind: 'structure', name: text } : null;
}
