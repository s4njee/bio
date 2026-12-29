import { unzipped } from './load.ts';

type Three = readonly [number, number, number];

/** What was measured in one spot of white matter. Places are to the left, up and to the front. */
export interface Spot {
  /** In mm from the middle of the scan. */
  readonly at: Three;
  /** How orderly water moves here: 0 all ways alike, 1 only one way. */
  readonly fa: number;
  /** How many directions the finer method finds. */
  readonly ways: number;
  /** How easily water moves along the three axes of this spot, where 1 is the easiest. */
  readonly long: Three;
  readonly axes: readonly [Three, Three, Three];
}

/** A slice through the white matter, and two answers for each spot in it. */
export interface Spots {
  /** How far apart they are, in mm. */
  readonly step: number;
  /** How far to the front the slice lies, in mm from the middle. */
  readonly front: number;
  readonly list: readonly Spot[];
  /** Directions all around, three numbers for each, and the triangles between them. */
  readonly ball: Float32Array;
  readonly faces: Uint16Array;
  /** For each spot how much of the fibres runs in each of these directions, up to 255. */
  readonly much: Uint8Array;
}

/** The two answers: one direction for each spot, or as many as there are. */
export type Answer = 'one' | 'all';

export function readSpots(bytes: ArrayBuffer): Spots {
  const long = new DataView(bytes).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long))) as {
    step: number;
    front: number;
    ball: number;
    faces: number;
    spots: Spot[];
  };
  const from = 4 + long;
  const ways = new Int16Array(bytes, from, 3 * head.ball);
  const faces = new Uint16Array(bytes, from + 6 * head.ball, 3 * head.faces);
  return {
    step: head.step,
    front: head.front,
    list: head.spots,
    ball: Float32Array.from(ways, (v) => v / 32767),
    faces,
    much: new Uint8Array(bytes, from + 6 * (head.ball + head.faces), head.ball * head.spots.length),
  };
}

/** The finer answer, for each spot and direction: which way the surface looks, and how far out it lies. */
export function skinsOf(spots: Spots): Uint8Array<ArrayBuffer> {
  const { ball, faces, list, much } = spots;
  const n = ball.length / 3;
  const out = new Uint8Array(4 * n * list.length);
  const at = new Float32Array(3 * n);
  const ways = new Float32Array(3 * n);
  for (let spot = 0; spot < list.length; spot++) {
    const reach = much.subarray(spot * n, (spot + 1) * n);
    for (let i = 0; i < 3 * n; i++) at[i] = (ball[i]! * reach[(i / 3) | 0]!) / 255;
    ways.fill(0);
    for (let f = 0; f < faces.length; f += 3) {
      const [a, b, c] = [3 * faces[f]!, 3 * faces[f + 1]!, 3 * faces[f + 2]!];
      const [ux, uy, uz] = [at[b]! - at[a]!, at[b + 1]! - at[a + 1]!, at[b + 2]! - at[a + 2]!];
      const [vx, vy, vz] = [at[c]! - at[a]!, at[c + 1]! - at[a + 1]!, at[c + 2]! - at[a + 2]!];
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const p of [a, b, c]) {
        ways[p]! += x;
        ways[p + 1]! += y;
        ways[p + 2]! += z;
      }
    }
    for (let i = 0; i < n; i++) {
      const far = Math.hypot(ways[3 * i]!, ways[3 * i + 1]!, ways[3 * i + 2]!);
      const to = 4 * (spot * n + i);
      // A surface that has shrunk to nothing looks straight out.
      for (let k = 0; k < 3; k++)
        out[to + k] = 127.5 + 127.5 * (far > 1e-12 ? ways[3 * i + k]! / far : ball[3 * i + k]!);
      out[to + 3] = reach[i]!;
    }
  }
  return out;
}

const COUNT = ['no clear direction', 'one direction', 'two directions', 'three directions'];

/** What to say about a spot. */
export function tellOf(spot: Spot, answer: Answer): string {
  const orderly = `order ${spot.fa.toFixed(2)}`;
  if (answer === 'one')
    return spot.fa < 0.3 ? `No clear direction, ${orderly}` : `One direction, ${orderly}`;
  const text = COUNT[spot.ways] ?? 'four directions or more';
  return `${text[0]!.toUpperCase()}${text.slice(1)}, ${orderly}`;
}

export async function loadSpots(root: string): Promise<Spots> {
  const response = await fetch(`${root}crossings.bin`);
  if (!response.ok) throw new Error('The crossings didn’t load.');
  return readSpots(await unzipped(response));
}
