import type { Shape, Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built, type Filling } from './build';
import { curveThrough, doubleHelix, looseAlong, wander, wayAt } from './curves';
import { addLipids, lipidBeads, type Spot, spread, SURFACE } from './membrane';
import {
  about,
  after,
  between,
  by,
  cross,
  dot,
  length,
  minus,
  OVER,
  plus,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/** Everything that swims in a bacterium. */
export const inBacterium = (room: Room | null, ribosomes = true): Filling => ({
  room,
  usual: 0.25,
  known: [
    ...(ribosomes ? ([['ribosome70', 18_000]] as const) : []),
    ['groel', 2500],
    ['polymerase', 5000],
    ['eftu', 90_000],
    ['trna', 200_000],
  ],
  rest: [
    ['adk', 0.28],
    ['citrate', 0.3],
    ['pfk', 0.22],
    ['pyk', 0.2],
  ],
});

/** The same for cells like ours. */
export const inAnimalCell = (room: Room | null): Filling => ({
  room,
  usual: 0.14,
  known: [
    ['ribosome80', 2500],
    ['proteasome', 700],
    ['trna', 25_000],
    ['hsp90', 9000],
  ],
  rest: [
    ['adk', 0.36],
    ['malate', 0.34],
    ['aldolase', 0.3],
  ],
});

// ── Inside a bacterium ──────────────────────────────────────────────────────

export function bacterium(structures: Structures, seed: number): Built {
  return new Builder(structures, [170, 120, 70], [true, true, true], seed).finish([
    inBacterium(null),
  ]);
}

// ── The wall of a bacterium ─────────────────────────────────────────────────

/** Heights of the middles of both membranes, and of the cell wall. */
const OUTER = 36;
const INNER = 13;
const WALL = 27;

/** Sugar chains on the outside of a membrane at a height, over the lipids that carry them. */
export function addSugarCoat(
  builder: Builder,
  height: number,
  places: Iterable<[number, number]>,
): void {
  const { random } = builder;
  const isFree = builder.lipidRoom();
  const chains = Array.from({ length: 6 }, (_, k) => {
    const id = `sugar${k}`;
    const beads = wander([0, 0, 0], [0, 1, 0], 11 + Math.floor(14 * random()), random, {
      step: 0.62,
      radius: 0.36,
      stiff: 0.62,
      inside: ([, y]) => y > 0,
    });
    builder.addShape(id, beads);
    return id;
  });
  for (const [x, z] of places) {
    if (!isFree([x, height + 1.7, z])) continue;
    const shape = chains[Math.floor(chains.length * random())]!;
    builder.add('sugar', [x, height + SURFACE, z], about([0, 1, 0], 2 * Math.PI * random()), {
      shape,
      joined: true,
      tremble: 0.3,
      solid: false,
    });
  }
}

export function envelope(structures: Structures, seed: number): Built {
  const [w, h, d] = [170, 120, 60] as const;
  const builder = new Builder(structures, [w, h, d], [true, false, true], seed);
  const { random } = builder;
  const inside: V3 = [0, INNER, 0];
  const at = (x: number, y: number, z: number): V3 => [x, y, z];
  const spin = () => about([0, 1, 0], 2 * Math.PI * random());

  // Every second one stands at the front, where the cut shows it.
  const front = d / 2 - 1.5;
  for (const [x, z] of [
    [-70, front],
    [-58, -16],
    [-41, front],
    [-24, -14],
    [-15, front],
    [3, -2],
    [20, front],
    [31, -15],
    [48, front],
    [62, -19],
    [71, front],
  ] as const) {
    builder.add('ompf', at(x, OUTER, z), spin(), { membrane: true });
  }
  for (const [x, z] of [
    [-55, 10],
    [8, -12],
    [52, 12],
  ] as const) {
    builder.add('synthase', at(x, inside[1], z), after(spin(), OVER), { membrane: true });
  }
  for (const [x, z] of [
    [-30, -8],
    [-10, 14],
    [32, 6],
    [74, -14],
  ] as const) {
    builder.add('maltose', at(x, inside[1], z), spin(), { membrane: true });
  }

  builder.addShape('lipid', lipidBeads(0.5));
  for (const y of [OUTER, INNER]) {
    const spots = function* (): Generator<Spot> {
      for (const [x, z] of spread(w, d, 0.95, random)) yield { at: [x, y, z], normal: [0, 1, 0] };
    };
    addLipids(builder, spots());
  }

  addSugarCoat(builder, OUTER, spread(w, d, 4.2, random));

  // The cell wall: sugar strands about 4 nm apart, tied by peptides.
  const strands = 14;
  const net: [number, number, number, number, number][] = [];
  const heightOf = (x: number, z: number) =>
    WALL + 0.8 * Math.sin((2 * Math.PI * 3 * x) / w + z * 0.3) + 0.5 * Math.cos(z * 0.5);
  for (let j = 0; j < strands; j++) {
    const z0 = ((j + 0.5) / strands - 0.5) * d;
    const zOf = (x: number, j2 = j) =>
      z0 + (j2 - j) * (d / strands) + 0.7 * Math.sin((2 * Math.PI * 5 * x) / w + j2 * 2);
    // Strands are short; now and then one ends and the next begins.
    let gap = Math.floor(30 * random());
    for (let x = -w / 2; x < w / 2; x += 0.55) {
      if (--gap < 0 && gap > -4) continue;
      if (gap <= -4) gap = 25 + Math.floor(50 * random());
      net.push([x, heightOf(x, zOf(x)), zOf(x), 0.42, 0]);
      if (random() < 0.13) {
        const [from, to] = [zOf(x), zOf(x, j + 1)];
        for (let k = 1; k < 7; k++) {
          const z = from + ((to - from) * k) / 7;
          net.push([x, heightOf(x, z) - 0.3 * Math.sin((k * Math.PI) / 7), z, 0.3, 1]);
        }
      }
    }
  }
  builder.addOwn('wall', 'wall', net, { tremble: 0.15 });

  // Nothing swims between you and the motor in the middle, so that its shaft can be seen to turn.
  const inFront: Room = (x, y, z) =>
    Math.max(Math.hypot(x - 8 - 0.3 * (z + 12), y - (INNER - 9) - 0.2 * (z + 12)) - 11, -12 - z);
  const cytoplasm: Room = (x, y, z) => Math.min(INNER - SURFACE - y, inFront(x, y, z));
  const between_: Room = (_x, y) => Math.min(OUTER - SURFACE - y, y - INNER - SURFACE);
  return builder.finish([
    inBacterium(cytoplasm),
    { room: between_, usual: 0.04, known: [], rest: [['mbp', 1]], stays: true },
  ]);
}

// ── From gene to protein ────────────────────────────────────────────────────

/** From the small half of a ribosome to its large half, where the new protein comes out. */
export function ribosomeExit({ beads, parts }: Shape): V3 {
  const sums = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  parts.forEach((part, i) => {
    const sum = sums[(part & 7) === 1 ? 1 : 0]!;
    for (let k = 0; k < 3; k++) sum[k]! += beads[4 * i + k]!;
    sum[3]!++;
  });
  const [large, small] = sums.map(([x, y, z, n]) => by([x!, y!, z!], 1 / n!)) as [V3, V3];
  return unit(minus(large, small));
}

/** From one ribosome to the next on the same strand, in nanometres. */
const QUEUE = 25;

export function gene(structures: Structures, seed: number): Built {
  const [w, h, d] = [180, 130, 64] as const;
  const builder = new Builder(structures, [w, h, d], [true, false, false], seed);
  const { random } = builder;
  const { marks } = structures.copying!;
  const [from, to, exit] = [marks.from, marks.to, marks.exit] as unknown as [V3, V3, V3];

  // Two polymerases on one gene. The one on the right began earlier, so its copy is longer.
  const sites: V3[] = [
    [-44, 44, 0],
    [34, 47, 0],
  ];
  sites.forEach((site) => builder.add('copying', site, OVER, { solid: false }));
  const end = (site: V3, p: V3) => plus(site, turned(OVER, p));
  const [a, b] = sites as [V3, V3];
  const lines: V3[][] = [
    [[-w / 2, 52, -6], [-72, 50, -5], plus(end(a, from), [-6, 1.5, 0]), end(a, from)],
    [
      end(a, to),
      plus(end(a, to), [6, 1.5, 0]),
      [-18, 49, 7],
      [6, 52, 5],
      plus(end(b, from), [-6, 1.5, 0]),
      end(b, from),
    ],
    [end(b, to), plus(end(b, to), [6, 1.5, 0]), [64, 51, -6], [w / 2, 52, -6]],
  ];
  lines.forEach((line, i) =>
    builder.addOwn('dna', `dna${i}`, doubleHelix(line, i), { tremble: 0.1 }),
  );
  for (const [i, at] of [
    [0, 0.35],
    [1, 0.42],
    [1, 0.62],
    [2, 0.6],
  ] as const) {
    const curve = curveThrough(lines[i]!, 1);
    const k = Math.floor(at * curve.length);
    const way = wayAt(curve, k);
    const up = unit(cross(way, [0, 0, 1]));
    builder.add('hu', plus(curve[k]!, by(up, 1.9)), toAxes(way, up));
  }

  // The copies, and the ribosomes on them.
  const paths: V3[][] = [
    [
      end(a, exit),
      [-48, 32, 6],
      [-60, 18, 8],
      [-72, 0, 2],
      [-62, -20, -6],
      [-44, -34, -4],
      [-30, -48, 4],
    ],
    [
      end(b, exit),
      [32, 34, 6],
      [40, 20, 8],
      [58, 8, 6],
      [72, -10, 0],
      [66, -34, -8],
      [44, -46, -6],
      [20, -38, 2],
      [2, -18, 6],
      [-16, -4, 2],
      [-26, 12, -6],
      [-12, 22, -10],
    ],
  ];
  const out = ribosomeExit(structures.ribosome70!);
  let made = 0;
  paths.forEach((path, n) => {
    const curve = curveThrough(path, 0.6);
    builder.addOwn('mrna', `mrna${n}`, looseAlong(curve, 0.42, random), {
      tremble: 0.2,
      solid: false,
    });
    const every = Math.round(QUEUE / 0.6);
    const ribosomes = Math.floor((curve.length - 34) / every) + 1;
    for (let k = 0; k < ribosomes; k++) {
      const i = 34 + k * every;
      const along = wayAt(curve, i);
      // The large half looks away from the bend, and to the front.
      const bend = minus(
        plus(curve[Math.max(0, i - 20)]!, curve[Math.min(curve.length - 1, i + 20)]!),
        by(curve[i]!, 2),
      );
      let away = plus(by(unit(bend), -1), [0, 0, 0.7]);
      away = unit(minus(away, by(along, dot(away, along))));
      const lie = after(about(away, 0.5 * random()), between(out, away));
      // The strand runs between both halves, a little towards the small one.
      const centre = plus(curve[i]!, by(away, 2.5));
      builder.add('polysome', centre, lie, { shape: 'ribosome70', solid: false });
      // The ribosome nearest the polymerase has read farthest along the message.
      const beads = wander(plus(centre, by(away, 9.5)), away, 10 + (ribosomes - k) * 9, random, {
        radius: 0.45,
        stiff: 0.3,
        inside: (p) => length(minus(p, centre)) > 11.2,
      });
      builder.addOwn('nascent', `nascent${made++}`, beads, { tremble: 0.3, solid: false });
    }
  });
  return builder.finish([inBacterium((_x, _y, z) => -12 - z, false)]);
}

// ── The fold of a mitochondrion ─────────────────────────────────────────────

/** The fold stands upright: two flat sides and a round edge on top. */
const EDGE = 7.7;
const TOP = 14;

export function crista(structures: Structures, seed: number): Built {
  const [w, h, d] = [130, 120, 84] as const;
  const builder = new Builder(structures, [w, h, d], [true, false, true], seed);
  const { random } = builder;
  // Pairs of motors ride on the edge. The middles of their rings are in the membrane.
  const pairs = 7;
  for (let i = 0; i < pairs; i++) {
    const z = ((i + 0.5) / pairs - 0.5) * d;
    builder.add('synthasePair', [0, TOP + EDGE * Math.SQRT1_2, z], about([0, 1, 0], 0.12), {
      membrane: true,
    });
  }
  // The respiratory chain is on the flat sides. Up, for these, is out into the matrix.
  const sides: readonly (readonly [string, 1 | -1, number, number, number])[] = [
    ['complex1', 1, -8, 27, 0.3],
    ['complex3', 1, -6, 8, 1.2],
    ['complex4', 1, -9, -4, 0.4],
    ['complex1', 1, -7, -22, 2.8],
    ['complex4', 1, -21, 35, 1.9],
    ['complex3', 1, -24, 18, 0.2],
    ['complex1', 1, -27, -2, 1.7],
    ['complex4', 1, -20, -19, 1.1],
    ['complex3', 1, -24, -33, 2.2],
    ['complex3', 1, -41, 33, 0.9],
    ['complex4', 1, -38, 21, 2.4],
    ['complex1', 1, -45, 5, 0.2],
    ['complex4', 1, -41, -15, 0.7],
    ['complex3', 1, -45, -28, 1.5],
    ['complex1', -1, -10, 24, 0.9],
    ['complex3', -1, -8, 4, 0.5],
    ['complex4', -1, -8, -9, 1.4],
    ['complex1', -1, -13, -26, 2.1],
    ['complex4', -1, -25, 10, 0.8],
    ['complex3', -1, -28, 31, 1.8],
    ['complex1', -1, -32, -6, 0.4],
    ['complex3', -1, -33, -30, 0.7],
    ['complex4', -1, -44, 22, 1.6],
    ['complex1', -1, -48, -20, 2.6],
    ['complex4', -1, -45, 38, 0.1],
  ];
  for (const [id, side, y, z, spin] of sides) {
    const up: V3 = [side, 0, 0];
    builder.add(id, [side * EDGE, y, z], after(about(up, spin), between([0, 1, 0], up)), {
      membrane: true,
    });
  }

  builder.addShape('lipid', lipidBeads(0.5));
  const bottom = -h / 2;
  const straight = TOP - bottom;
  const round = Math.PI * EDGE;
  const spots = function* (): Generator<Spot> {
    for (const [s, z] of spread(2 * straight + round, d, 0.95, random)) {
      const along = s + straight + round / 2;
      if (along < straight) yield { at: [-EDGE, bottom + along, z], normal: [-1, 0, 0] };
      else if (along > straight + round) {
        yield { at: [EDGE, TOP - (along - straight - round), z], normal: [1, 0, 0] };
      } else {
        const angle = Math.PI - (along - straight) / EDGE;
        const normal: V3 = [Math.cos(angle), Math.sin(angle), 0];
        yield { at: plus([0, TOP, z], by(normal, EDGE)), normal };
      }
    }
  };
  addLipids(builder, spots());

  /** From the middle of the membrane, positive outside of the fold. */
  const outside: Room = (x, y) => (y > TOP ? Math.hypot(x, y - TOP) - EDGE : Math.abs(x) - EDGE);
  return builder.finish([
    {
      room: (x, y, z) => outside(x, y, z) - SURFACE,
      usual: 0.26,
      known: [],
      rest: [
        ['citrate', 0.4],
        ['malate', 0.4],
        ['adk', 0.2],
      ],
    },
    {
      room: (x, y, z) => -outside(x, y, z) - SURFACE,
      usual: 0.05,
      known: [],
      rest: [['cytc', 1]],
      stays: true,
    },
  ]);
}

// ── Tracks in a cell ────────────────────────────────────────────────────────

export function tracks(structures: Structures, seed: number): Built {
  const tube = structures.tubulin!.marks as Record<'turn' | 'rise' | 'repeat' | 'out', number>;
  const fibre = structures.actin!.marks as Record<'turn' | 'rise', number>;
  // As long as a whole number of tubulin pairs, so that the tube goes round without a seam.
  const [w, h, d] = [21 * tube.repeat, 130, 72] as const;
  const builder = new Builder(structures, [w, h, d], [true, false, true], seed);
  const { random } = builder;

  // The tube runs along x: up in the shape's own frame is towards +x, and its side is up.
  const axisY = -42;
  const lay = toAxes([0, 1, 0], [1, 0, 0]);
  // Rolled a little to the front, or its edge would hide half of the feet.
  const roll = 0.22;
  const pairAt = (strand: number, k: number) => {
    let along = strand * tube.rise + k * tube.repeat;
    along -= w * Math.round(along / w);
    return {
      at: [along, axisY, 0] as V3,
      turn: after(lay, about([0, 1, 0], roll + strand * tube.turn)),
    };
  };
  for (let strand = 0; strand < 13; strand++) {
    for (let k = 0; k < 21; k++) {
      const { at, turn } = pairAt(strand, k);
      builder.add('tubulin', at, turn, { tremble: 0.05 });
    }
  }

  // Actin, across the top.
  const slope = 0.12;
  const way: V3 = unit([1, slope, 0]);
  const along = toAxes(cross(way, [0, 0, 1]), way);
  const count = Math.floor((w * 1.02) / fibre.rise);
  for (let i = 0; i < count; i++) {
    const at = plus([0, 51, -8], by(way, (i - count / 2) * fibre.rise));
    if (Math.abs(at[0]) > w / 2) continue;
    builder.add('actin', at, after(along, about([0, 1, 0], i * fibre.turn)), { tremble: 0.08 });
  }

  // A parcel, held by two motors. Each has both feet on one strand, 8 nm apart.
  const parcel: V3 = [0, 9, 0];
  const PARCEL = 25;
  const MIDDLE = PARCEL - SURFACE;
  const head = structures.kinesinHead!;
  const mean = [0, 1, 2].map((k) => {
    let sum = 0;
    for (let i = k; i < head.beads.length; i += 4) sum += head.beads[i]!;
    return (4 * sum) / head.beads.length;
  }) as unknown as V3;
  for (const [k, strand] of [
    [-2, 0],
    [1, 0],
  ] as const) {
    const feet = [0, 1].map((step) => {
      const { at, turn } = pairAt(strand, k + step);
      builder.add('kinesin', at, turn, { shape: 'kinesinHead', solid: false });
      return plus(at, turned(turn, mean));
    }) as [V3, V3];
    const neck = plus(by(plus(...feet), 0.5), [0, 3.4, 0]);
    const reach = unit(minus(neck, parcel));
    const tail = plus(parcel, by(reach, PARCEL + 0.6));
    const side = k < 0 ? -1 : 1;
    const middle = plus(by(plus(neck, tail), 0.5), [side * 3.5, 0, 2]);
    const thread = (p: V3, q: V3, part: number) =>
      curveThrough([p, plus(by(plus(p, q), 0.5), [0, 0.5, 0]), q], 0.6).map(
        (at): [number, number, number, number, number] => [...at, 0.45, part],
      );
    builder.addOwn(
      'kinesin',
      `stalk${k + 2}`,
      [
        ...thread(plus(feet[0], [0, 1.6, 0]), neck, 0),
        ...thread(plus(feet[1], [0, 1.6, 0]), neck, 2),
        ...curveThrough([neck, middle, tail], 0.7).map(
          (at): [number, number, number, number, number] => [...at, 0.95, 1],
        ),
      ],
      { solid: false },
    );
  }

  // Lipids on a ball: as many outside as the area asks for, and fewer inside.
  builder.addShape('lipid', lipidBeads(0.52));
  for (const side of [1, -1] as const) {
    const n = Math.round((4 * Math.PI * (MIDDLE + side) ** 2) / 1.0);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * i + 1) / n;
      const s = Math.sqrt(1 - y * y);
      const normal: V3 = [s * Math.cos(2.399963 * i), y, s * Math.sin(2.399963 * i)];
      const at = plus(parcel, by(normal, MIDDLE + 0.4 * (random() - 0.5)));
      const crooked = plus(by(normal, side), [
        0.5 * (random() - 0.5),
        0.5 * (random() - 0.5),
        0.5 * (random() - 0.5),
      ]);
      builder.add('vesicle', at, between([0, 1, 0], crooked), {
        shape: 'lipid',
        joined: true,
        tremble: 0.2,
        solid: false,
      });
    }
  }
  const travel = 3 * tube.repeat;
  const outside: Room = (x, y, z) =>
    Math.hypot(Math.max(0, Math.abs(x - parcel[0]) - travel), y - parcel[1], z - parcel[2]) -
    PARCEL;
  // Nothing large fits into the tube, though small molecules would.
  const room: Room = (x, y, z) => Math.min(outside(x, y, z), Math.hypot(y - axisY, z) - 11);
  return builder.finish([inAnimalCell(room)]);
}

// ── The gate of the nucleus ─────────────────────────────────────────────────

/** Half of the way between both membranes of the envelope. */
const HALF = 14;

export function nucleus(structures: Structures, seed: number): Built {
  const [w, h, d] = [180, 140, 180] as const;
  const builder = new Builder(structures, [w, h, d], [true, false, true], seed);
  const { random } = builder;
  const hole = structures.pore!.marks.membrane as number;
  // The structure is one of eight equal parts around the hole.
  const { beads: eighth, parts } = structures.pore!;
  builder.addShape(
    'ring',
    Array.from({ length: 8 }, (_, k) => about([0, 1, 0], (k * Math.PI) / 4)).flatMap((turn) =>
      Array.from(parts, (part, i): [number, number, number, number, number] => {
        const [x, y, z, r] = eighth.subarray(4 * i, 4 * i + 4) as unknown as [
          number,
          number,
          number,
          number,
        ];
        return [...turned(turn, [x, y, z]), r, part];
      }),
    ),
  );
  builder.add('pore', [0, 0, 0], undefined, { shape: 'ring', membrane: true });

  // Both membranes meet at the pore, in half a ring.
  const bend = hole + HALF;
  builder.addShape('lipid', lipidBeads(0.68));
  const spots = function* (): Generator<Spot> {
    for (const y of [HALF, -HALF]) {
      for (const [x, z] of spread(w, d, 1.75, random)) {
        if (Math.hypot(x, z) > bend) yield { at: [x, y, z], normal: [0, Math.sign(y), 0] };
      }
    }
    const rows = Math.round((Math.PI * HALF) / 1.25);
    for (let j = 0; j < rows; j++) {
      const angle = Math.PI / 2 + (Math.PI * (j + 0.5)) / rows;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const far = bend + HALF * cos;
      const n = Math.round((2 * Math.PI * far) / 1.35);
      for (let i = 0; i < n; i++) {
        const around = (2 * Math.PI * (i + (j % 2) / 2)) / n;
        const out: V3 = [Math.cos(around), 0, Math.sin(around)];
        yield {
          at: [far * out[0], HALF * sin, far * out[2]],
          normal: [cos * out[0], sin, cos * out[2]],
        };
      }
    }
  };
  addLipids(builder, spots());

  // Loose chains, tied to the inside of the ring.
  const chains = 144;
  const loose: ReturnType<typeof wander> = [];
  for (let i = 0; i < chains; i++) {
    const around = (2 * Math.PI * (i + random())) / chains;
    const y = 26 * (random() - 0.5);
    const from: V3 = [23 * Math.cos(around), y, 23 * Math.sin(around)];
    loose.push(
      ...wander(from, [-from[0], 0, -from[2]], 46, random, {
        step: 0.85,
        radius: 0.42,
        stiff: 0.25,
        inside: ([x, v, z]) => Math.hypot(x, z) < 24 && Math.abs(v) < 21,
      }),
    );
  }
  builder.addOwn('fg', 'fg', loose, { solid: false, tremble: 0.5 });

  builder.add('importin', [0, 4, -8], undefined, { solid: false });
  builder.addShape('importCargo', [
    [-1.8, 0, 0, 1.7],
    [0, 1, 1.2, 1.9],
    [1.3, 0, 0, 1.8],
    [0, -1.4, 0, 1.7],
    [0, 0.5, -1.6, 1.8],
  ]);
  builder.add('importCargo', [4.5, 4, -8], undefined, { solid: false });

  // DNA on its spools, like beads on a string, back and forth below the gate.
  const nodes: V3[] = [];
  const lanes = 5;
  for (let lane = 0; lane < lanes; lane++) {
    const z = ((lane + 0.5) / lanes - 0.5) * (d - 14);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (w - 14) * (lane % 2 ? -1 : 1);
      nodes.push([
        x + 3 * (random() - 0.5),
        -51 + (i % 2 ? 9 : -9) + 3 * (random() - 0.5),
        z + (i % 2 ? 5 : -5) + 4 * (random() - 0.5),
      ]);
    }
  }
  nodes.forEach((at, i) => {
    const way = unit(minus(nodes[Math.min(nodes.length - 1, i + 1)]!, nodes[Math.max(0, i - 1)]!));
    const flat = unit(cross(way, unit([random() - 0.5, 1, random() - 0.5])));
    builder.add('nucleosome', at, toAxes(way, flat));
  });
  nodes.slice(1).forEach((to, i) => {
    const from = nodes[i]!;
    const way = unit(minus(to, from));
    const [p, q] = [plus(from, by(way, 4.6)), minus(to, by(way, 4.6))];
    const sag: V3 = [2 * (random() - 0.5), 3 * (random() - 0.5), 3 * (random() - 0.5)];
    const link = [p, plus(by(plus(p, q), 0.5), sag), q];
    builder.addOwn('dna', `link${i}`, doubleHelix(link, i), { tremble: 0.1 });
  });

  // Rooms: above and below the envelope, away from the ring, and the hole itself for carriers.
  const envelope: Room = (x, y, z) => {
    const far = Math.hypot(x, z);
    return far > bend ? Math.abs(y) - HALF : Math.hypot(far - bend, y) - HALF;
  };
  const above: Room = (x, y, z) =>
    Math.min(envelope(x, y, z) - SURFACE, Math.hypot(x, z) < 27 ? y - 26 : y);
  const below: Room = (x, y, z) =>
    Math.min(envelope(x, y, z) - SURFACE, Math.hypot(x, z) < 27 ? -y - 26 : -y);
  const channel: Room = (x, y, z) => Math.min(20 - Math.hypot(x, z), 30 - Math.abs(y));
  return builder.finish([
    inAnimalCell(above),
    {
      room: below,
      usual: 0.07,
      known: [
        ['ran', 60_000],
        ['importin', 4000],
      ],
      rest: [
        ['adk', 0.5],
        ['malate', 0.5],
      ],
    },
    { room: channel, usual: 0.05, known: [['importin', 105_000]], rest: [['ran', 1]], stays: true },
  ]);
}
