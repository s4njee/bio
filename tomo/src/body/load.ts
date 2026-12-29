import type { FilmFacts } from './film.ts';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** One part of her. Lengths are in mm from the corner of the scan: right, front, up. */
export interface Part {
  readonly id: string;
  readonly cm3: number;
  /** How bright it is on average, in Hounsfield units. */
  readonly hu: number;
  readonly middle: readonly [number, number, number];
  /** Goes on beyond the end of the scan. */
  /** Its lowest and highest corner, in mm. */
  readonly low: readonly number[];
  readonly high: readonly number[];
  readonly cut: boolean;
  /** For a nerve root: how many mm of it were followed on the scan, and how many were filled in. */
  readonly way?: readonly [number, number];
  /** For airways: how long all their branches are together, in mm, and how many ends they have. */
  readonly tubes?: { readonly mm: number; readonly ends: number };
  /** For arteries: how thick the thinnest and the thickest stretches are, in mm. */
  readonly wide?: readonly [number, number];
  /** Four numbers for each corner: left, up and front in 1/20 mm from the middle, and nothing. */
  readonly at: Int16Array;
  /** Which way is out, and how much light gets there, up to 127. */
  readonly ways: Int8Array;
  readonly corners: Uint32Array;
  /** Only for what beats: how far each corner goes with each pattern of movement. */
  readonly moves?: Int8Array;
  /** And how much room is in it at each moment, in ml. */
  readonly beat?: readonly number[];
}

/** How a beat goes, as a mix of a few patterns of movement. */
export interface Rhythm {
  readonly moments: number;
  /** How long a whole beat took. */
  readonly ms: number;
  /** For each moment how much there is of each pattern, in mm. */
  readonly amounts: readonly (readonly number[])[];
}

export interface Slices {
  readonly size: readonly [number, number, number];
  readonly low: readonly [number, number, number];
  readonly across: number;
  readonly down: number;
  readonly sheets: number;
}

export interface Body {
  readonly parts: readonly Part[];
  /** Which part each number on the slices means, from 1 on. */
  readonly order: readonly string[];
  readonly slices: Slices;
  readonly size: readonly [number, number, number];
  readonly mm: number;
  readonly beat?: Rhythm;
  readonly film?: FilmFacts;
}

type Range = readonly [number, number];
interface Packed extends Omit<Part, 'at' | 'ways' | 'corners' | 'moves'> {
  readonly vertices: number;
  readonly corners: number;
  readonly at: Range;
  readonly ways: Range;
  readonly list: Range;
  readonly moves?: Range;
}

/** Some servers unpack a gzipped file on the way, and some hand it over as it is. */
export async function unzipped(response: Response): Promise<ArrayBuffer> {
  const bytes = await response.arrayBuffer();
  const [a, b] = new Uint8Array(bytes, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export async function readBody(bytes: ArrayBuffer): Promise<Body> {
  await MeshoptDecoder.ready;
  const long = new DataView(bytes).getUint32(0, true);
  const { parts, ...rest } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 4, long)),
  ) as Omit<Body, 'parts'> & { parts: readonly Packed[] };
  const piece = ([from, size]: Range) => new Uint8Array(bytes, 4 + long + from, size);
  return {
    ...rest,
    parts: parts.map(({ vertices, corners, at, ways, list, moves, ...fact }) => {
      const places = new Uint8Array(8 * vertices);
      const outs = new Uint8Array(4 * vertices);
      const faces = new Uint8Array(4 * corners);
      MeshoptDecoder.decodeVertexBuffer(places, vertices, 8, piece(at));
      MeshoptDecoder.decodeVertexBuffer(outs, vertices, 4, piece(ways));
      MeshoptDecoder.decodeIndexBuffer(faces, corners, 4, piece(list));
      const wide = 3 * (rest.beat?.amounts[0]?.length ?? 0);
      const bends = new Uint8Array(moves ? wide * vertices : 0);
      if (moves) MeshoptDecoder.decodeVertexBuffer(bends, vertices, wide, piece(moves));
      return {
        ...fact,
        at: new Int16Array(places.buffer),
        ways: new Int8Array(outs.buffer),
        corners: new Uint32Array(faces.buffer),
        ...(moves && { moves: new Int8Array(bends.buffer) }),
      };
    }),
  };
}

export async function loadBody(root: string): Promise<Body> {
  const response = await fetch(`${root}body.bin`);
  if (!response.ok) throw new Error('The shapes didn’t load.');
  return readBody(await unzipped(response));
}
