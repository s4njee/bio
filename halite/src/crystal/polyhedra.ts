import { angleAt, cross, dot, length, middle, normalize, subtract, type Vec3 } from './cell';

export interface Face {
  /** Indices of its corners, going round. */
  readonly corners: readonly number[];
  readonly normal: Vec3;
}

/** The faces of the smallest solid that holds all points. Empty if they lie in one plane. */
export function convexHull(points: readonly Vec3[]): Face[] {
  const faces: Face[] = [];
  const seen = new Set<string>();
  const n = points.length;
  const size = Math.max(...points.map((p) => length(subtract(p, points[0]!))), 1e-9);
  // Real polyhedra are a little bent; corners this close to a plane are on it.
  const slack = 0.02 * size;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const across = cross(subtract(points[j]!, points[i]!), subtract(points[k]!, points[i]!));
        if (length(across) < 1e-6 * size * size) continue;
        let normal = normalize(across);
        const heights = points.map((p) => dot(normal, subtract(p, points[i]!)));
        const above = heights.some((h) => h > slack);
        const below = heights.some((h) => h < -slack);
        if (above === below) continue;
        if (above) normal = [-normal[0], -normal[1], -normal[2]];
        const corners = heights.flatMap((h, at) => (Math.abs(h) <= slack ? [at] : []));
        const key = corners.join();
        if (seen.has(key)) continue;
        seen.add(key);
        faces.push({ corners: goRound(points, corners, normal), normal });
      }
  return faces;
}

function goRound(points: readonly Vec3[], corners: readonly number[], normal: Vec3): number[] {
  const centre = middle(corners.map((i) => points[i]!));
  const u = normalize(subtract(points[corners[0]!]!, centre));
  const v = cross(normal, u);
  const turn = (i: number) => {
    const d = subtract(points[i]!, centre);
    return Math.atan2(dot(d, v), dot(d, u));
  };
  return [...corners].sort((p, q) => turn(p) - turn(q));
}

export interface Shape {
  readonly name: string;
  /** For the middle of a sentence, such as “an octahedron”. */
  readonly phrase: string;
  /** How far its angles are from the ideal ones, in degrees. */
  readonly deviation: number;
}

const T = 1 / Math.sqrt(3);
const G = (1 + Math.sqrt(5)) / 2;
const signs = [-1, 1];
const ring = (n: number, radius: number, z: number, turn = 0): Vec3[] =>
  Array.from({ length: n }, (_, i): Vec3 => {
    const angle = (2 * Math.PI * (i + turn)) / n;
    return [radius * Math.cos(angle), radius * Math.sin(angle), z];
  });

const IDEAL: readonly (readonly [string, string, readonly Vec3[]])[] = [
  [
    'Line',
    'a straight line',
    [
      [0, 0, 1],
      [0, 0, -1],
    ],
  ],
  ['Bent', 'a bent line', ring(3, 1, 0).slice(0, 2)],
  ['Triangle', 'a flat triangle', ring(3, 1, 0)],
  ['Pyramid', 'a low pyramid', ring(3, 1, 0.35)],
  [
    'Tetrahedron',
    'a tetrahedron',
    [
      [T, T, T],
      [T, -T, -T],
      [-T, T, -T],
      [-T, -T, T],
    ],
  ],
  ['Square', 'a flat square', ring(4, 1, 0)],
  ['Square pyramid', 'a square pyramid', [...ring(4, 1, 0), [0, 0, 1]]],
  ['Trigonal bipyramid', 'a trigonal bipyramid', [...ring(3, 1, 0), [0, 0, 1], [0, 0, -1]]],
  ['Octahedron', 'an octahedron', [...ring(4, 1, 0), [0, 0, 1], [0, 0, -1]]],
  ['Trigonal prism', 'a trigonal prism', [...ring(3, 1, 0.75), ...ring(3, 1, -0.75)]],
  ['Pentagonal bipyramid', 'a pentagonal bipyramid', [...ring(5, 1, 0), [0, 0, 1], [0, 0, -1]]],
  ['Cube', 'a cube', signs.flatMap((x) => signs.flatMap((y) => signs.map((z): Vec3 => [x, y, z])))],
  ['Square antiprism', 'a square antiprism', [...ring(4, 1, 0.55), ...ring(4, 1, -0.55, 0.5)]],
  [
    'Tricapped prism',
    'a trigonal prism with three caps',
    [...ring(3, 1, 0.9), ...ring(3, 1, -0.9), ...ring(3, 1, 0, 0.5)],
  ],
  [
    'Cuboctahedron',
    'a cuboctahedron',
    signs.flatMap((p) =>
      signs.flatMap((q): Vec3[] => [
        [p, q, 0],
        [p, 0, q],
        [0, p, q],
      ]),
    ),
  ],
  [
    'Anticuboctahedron',
    'an anticuboctahedron',
    [
      ...ring(6, 1, 0),
      ...ring(3, T, Math.sqrt(2 / 3), 0.25),
      ...ring(3, T, -Math.sqrt(2 / 3), 0.25),
    ],
  ],
  [
    'Icosahedron',
    'an icosahedron',
    signs.flatMap((p) =>
      signs.flatMap((q): Vec3[] => [
        [0, p, q * G],
        [p, q * G, 0],
        [q * G, 0, p],
      ]),
    ),
  ],
];

const anglesOf = (points: readonly Vec3[], centre: Vec3): number[] => {
  const angles: number[] = [];
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++)
      angles.push(angleAt(points[i]!, centre, points[j]!));
  return angles.sort((p, q) => p - q);
};

/** Beyond this it isn't that shape in any useful sense. */
const MOST = 14;

/** The shape that the neighbours make around an atom, or null if it has no common name. */
export function shapeOf(points: readonly Vec3[], centre: Vec3): Shape | null {
  const angles = anglesOf(points, centre);
  let best: Shape | null = null;
  for (const [name, phrase, ideal] of IDEAL) {
    if (ideal.length !== points.length) continue;
    const wanted = anglesOf(ideal, [0, 0, 0]);
    const deviation = Math.sqrt(
      angles.reduce((sum, a, i) => sum + (a - wanted[i]!) ** 2, 0) / angles.length,
    );
    if (!best || deviation < best.deviation) best = { name, phrase, deviation };
  }
  // Two or three neighbours always have a shape; how bent it is doesn't change what it's called.
  return best && (points.length <= 3 || best.deviation <= MOST) ? best : null;
}
