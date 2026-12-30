import { expect, it } from 'vitest';
import { printModel } from '../../src/model/print';
import { buildScene } from '../../src/model/scene';
import { objectOf } from './helpers';

/** Corners as numbers, in millimetres. */
function read(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer);
  const n = view.getUint32(80, true);
  expect(bytes.byteLength).toBe(84 + 50 * n);
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: 3 }, (_, j) =>
      Array.from({ length: 3 }, (_, k) =>
        view.getFloat32(84 + 50 * i + 12 * (j + 1) + 4 * k, true),
      ),
    ),
  );
}

it('makes closed parts of the size asked for', async () => {
  const model = printModel(buildScene(await objectOf('salt')), { size: 80 })!;
  const triangles = read(model.bytes);
  const all = triangles.flat(2);
  expect(Math.min(...all)).toBeGreaterThan(-1);
  expect(Math.max(...all)).toBeLessThan(81);
  expect(Math.max(...model.sides)).toBeCloseTo(80, 6);
  expect(model.loose).toBe(0);
  // Each edge belongs to two triangles that run along it in opposite directions.
  const edges = new Map<string, number>();
  const name = (p: number[]) => p.map((x) => (Math.round(x * 1e3) / 1e3 + 0).toFixed(3)).join();
  let volume = 0;
  for (const [a, b, c] of triangles as [number[], number[], number[]][]) {
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const) {
      const [from, to] = [name(p), name(q)];
      edges.set(`${from}>${to}`, (edges.get(`${from}>${to}`) ?? 0) + 1);
    }
    volume +=
      (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) -
        a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) +
        a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
      6;
  }
  let open = 0;
  for (const [edge, n] of edges) if (edges.get(edge.split('>').reverse().join('>')) !== n) open++;
  expect(open).toBe(0);
  // Faces that look outwards enclose a positive volume.
  expect(volume).toBeGreaterThan(0);
});

it('leaves out what would fall off, and knows when nothing holds', async () => {
  const graphite = printModel(buildScene(await objectOf('graphite')), { size: 80 })!;
  expect(graphite.loose).toBeGreaterThan(0);
  expect(printModel(buildScene(await objectOf('salt', { bonds: false })), { size: 80 })).toBeNull();
  const full = printModel(buildScene(await objectOf('gold', { style: 'space-filling' })), {
    size: 80,
  })!;
  expect(full.loose).toBe(0);
});
