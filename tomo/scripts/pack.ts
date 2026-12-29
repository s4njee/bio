/**
 * Packs the surfaces that prepare.py made into one small file for the page:
 *   node scripts/pack.ts <working folder> <folder of the scan in public>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, inflateRawSync } from 'node:zlib';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [work, target] = process.argv.slice(2) as [string, string];
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

interface Facts {
  facts: Record<string, Record<string, unknown> & { low: number[]; high: number[]; cm3: number }>;
  order: string[];
  slices: { size: [number, number, number]; low: number[] };
  size: number[];
  mm: number;
  /** Only for a scan that moves: how the beat goes, and the slices that were taken of it. */
  beat?: { moments: number; ms: number; amounts: number[][] };
  film?: unknown;
}
const { facts, order, slices, size, mm, beat, film } = JSON.parse(
  readFileSync(`${work}/facts.json`, 'utf8'),
) as Facts;

/** One array of a file that numpy wrote. */
function arrays(path: string): Record<string, { data: Buffer; shape: number[] }> {
  const zip = readFileSync(path);
  const out: Record<string, { data: Buffer; shape: number[] }> = {};
  let at = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  at = zip.readUInt32LE(at + 16);
  while (zip.readUInt32LE(at) === 0x02014b50) {
    const [packed, name, extra, note] = [20, 28, 30, 32].map((k) =>
      k === 20 ? zip.readUInt32LE(at + k) : zip.readUInt16LE(at + k),
    ) as [number, number, number, number];
    const start = zip.readUInt32LE(at + 42);
    const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
    const raw = zip.subarray(from, from + packed);
    const npy = zip.readUInt16LE(at + 10) ? inflateRawSync(raw) : raw;
    const long = npy.readUInt16LE(8);
    const head = npy.toString('latin1', 10, 10 + long);
    out[zip.toString('utf8', at + 46, at + 46 + name).replace('.npy', '')] = {
      data: Buffer.from(npy.subarray(10 + long)),
      shape: /\(([^)]*)\)/
        .exec(head)![1]!
        .split(',')
        .filter((v) => v.trim())
        .map(Number),
    };
    at += 46 + name + extra + note;
  }
  return out;
}

/** How many triangles a part gets. The brain is all folds, so its parts need more for their size. */
const goalOf = (name: string, cm3: number): number => {
  if (beat) return Math.max(4000, 1500 * Math.sqrt(cm3));
  // Two people at once. The airways are thin and long, so their size says little.
  if (/^air_vessels_/.test(name)) return 42_000;
  if (/^air_lung_/.test(name)) return 9000;
  if (/^air_cloud_/.test(name)) return Math.max(600, 2600 * Math.sqrt(cm3));
  if (/^air_(upper|middle|lower)_/.test(name)) return 7000 * Math.sqrt(cm3);
  if (/^air_/.test(name)) return 3000;
  if (mm > 1) return Math.max(1200, 420 * Math.sqrt(cm3));
  if (name === 'arteries_brain') return 90_000;
  // Long thin tubes: what counts is how long they are.
  if (/^arteries_/.test(name)) return 34 * (facts[name]!.tubes as { mm: number }).mm + 1500;
  if (name === 'roots_threads') return 110_000;
  if (/^roots_[LS]\d/.test(name)) return 3200;
  if (/^white_/.test(name)) return 62_000;
  if (/^person_(outer|white|cerebellum)/.test(name)) return 48_000;
  if (/^cerebellum_(left|right)$/.test(name)) return 52_000;
  return Math.max(1800, 1450 * Math.sqrt(cm3));
};

const chunks: Buffer[] = [];
let written = 0;
const put = (data: Uint8Array) => {
  const from = written;
  chunks.push(Buffer.from(data));
  written += data.length;
  const rest = (4 - (written % 4)) % 4;
  chunks.push(Buffer.alloc(rest));
  written += rest;
  return [from, data.length];
};

/** Twentieths of a millimetre from the middle of the scan: her left, up, and to the front. */
const middle = size.map((n) => (n * mm) / 2);
const parts = [];
let all = 0;
for (const [name, fact] of Object.entries(facts)) {
  const { places, normals, light, faces, moves } = arrays(`${work}/${name}.npz`);
  const floats = (one: { data: Buffer }) =>
    new Float32Array(one.data.buffer, one.data.byteOffset, one.data.length / 4);
  const from = floats(places!);
  const n = from.length / 3;
  const at = new Float32Array(3 * n);
  const ways = new Float32Array(4 * n);
  const [way, lit] = [floats(normals!), floats(light!)];
  for (let i = 0; i < n; i++) {
    at[3 * i] = middle[0]! - from[3 * i]!;
    at[3 * i + 1] = from[3 * i + 2]! - middle[2]!;
    at[3 * i + 2] = from[3 * i + 1]! - middle[1]!;
    ways.set([-way[3 * i]!, way[3 * i + 2]!, way[3 * i + 1]!, lit[i]!], 4 * i);
  }
  const corners = new Uint32Array(
    faces!.data.buffer.slice(faces!.data.byteOffset, faces!.data.byteOffset + faces!.data.length),
  );
  // Large quiet surfaces need fewer triangles than small ones.
  const goal = Math.min(
    corners.length,
    3 *
      Math.round(
        name === 'lung_vessels' ? 22_000 : name === 'muscles' ? 70_000 : goalOf(name, fact.cm3),
      ),
  );
  const [thin] = MeshoptSimplifier.simplifyWithAttributes(
    corners,
    at,
    3,
    ways,
    4,
    [0.6, 0.6, 0.6, 0.3],
    null,
    goal,
    name === 'lung_vessels' ? 0.02 : 0.02,
    ['LockBorder'],
  );
  const [order_, count] = MeshoptEncoder.reorderMesh(thin, true, true);
  const packedAt = new Int16Array(4 * count);
  const packedWay = new Int8Array(4 * count);
  order_.forEach((to, i) => {
    if (to === 0xffffffff) return;
    for (let k = 0; k < 3; k++) packedAt[4 * to + k] = Math.round(at[3 * i + k]! * 20);
    for (let k = 0; k < 4; k++) packedWay[4 * to + k] = Math.round(ways[4 * i + k]! * 127);
  });
  // Each pattern of movement in three whole numbers, for every corner.
  const modes = moves ? moves.shape[1]! : 0;
  const packedMoves = new Int8Array(3 * modes * count);
  if (moves) {
    const by = floats(moves);
    order_.forEach((to, i) => {
      if (to === 0xffffffff) return;
      for (let m = 0; m < modes; m++) {
        const [x, y, z] = by.subarray(3 * (modes * i + m), 3 * (modes * i + m) + 3);
        packedMoves.set([-x!, z!, y!].map(Math.round), 3 * (modes * to + m));
      }
    });
  }
  all += thin.length / 3;
  parts.push({
    id: name,
    ...fact,
    vertices: count,
    corners: thin.length,
    at: put(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(packedAt.buffer), count, 8)),
    ways: put(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(packedWay.buffer), count, 4)),
    ...(moves && {
      moves: put(
        MeshoptEncoder.encodeVertexBuffer(new Uint8Array(packedMoves.buffer), count, 3 * modes),
      ),
    }),
    list: put(
      MeshoptEncoder.encodeIndexBuffer(
        new Uint8Array(thin.buffer, thin.byteOffset, thin.byteLength),
        thin.length,
        4,
      ),
    ),
  });
}
const head = Buffer.from(JSON.stringify({ parts, order, slices, size, mm, beat, film }));
const long = Buffer.alloc(4);
long.writeUInt32LE(head.length);
const pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
long.writeUInt32LE(head.length + pad.length);
const file = gzipSync(Buffer.concat([long, head, pad, ...chunks]), { level: 9 });
writeFileSync(`${target}/body.bin`, file);
const owner = gzipSync(readFileSync(`${work}/owner.raw`), { level: 9 });
writeFileSync(`${target}/owner.bin`, owner);
console.log(
  parts.length,
  'parts,',
  all,
  'triangles;',
  file.length >> 10,
  'kB of shapes,',
  owner.length >> 10,
  'kB of names for the slices',
);
