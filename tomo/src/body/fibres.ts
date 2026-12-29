import { unzipped } from './load.ts';

/** One bundle of nerve fibres. */
export interface Bundle {
  readonly id: string;
  readonly strands: number;
  /** How many points each strand has. */
  readonly points: number;
  /** How long a strand is on average. */
  readonly mm: number;
  /** Whether it is known which way the signals run. If so, they run along the points. */
  readonly known: boolean;
  /** How many strands there are in the atlas. */
  readonly all: number;
  /** Three numbers for each point: left, up and front in 1/20 mm from the middle of the scan. */
  readonly at: Int16Array;
}

export function readFibres(bytes: ArrayBuffer): readonly Bundle[] {
  const long = new DataView(bytes).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long))) as (Omit<
    Bundle,
    'at'
  > & { from: number })[];
  return head.map(({ from, ...fact }) => {
    const n = fact.strands * fact.points;
    const raw = new Uint8Array(bytes, 4 + long + from, 6 * n);
    const at = new Int16Array(3 * n);
    for (let k = 0; k < 3; k++)
      for (let strand = 0; strand < fact.strands; strand++) {
        let now = 0;
        for (let point = 0; point < fact.points; point++) {
          // For each direction the first points of all strands come first, then the second ones.
          const i = (k * fact.points + point) * fact.strands + strand;
          now += ((raw[i]! | (raw[3 * n + i]! << 8)) << 16) >> 16;
          at[3 * (strand * fact.points + point) + k] = now;
        }
      }
    return { ...fact, at };
  });
}

export async function loadFibres(root: string): Promise<readonly Bundle[]> {
  const response = await fetch(`${root}fibres.bin`);
  if (!response.ok) throw new Error('The fibres didn’t load.');
  return readFibres(await unzipped(response));
}
