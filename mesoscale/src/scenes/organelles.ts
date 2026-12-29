import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { type Beads, curveThrough, wander } from './curves';
import { addLipids, largeLipid, type Spot } from './membrane';
import { inAnimalCell } from './places';
import { type Body, clearOf, merged, remembered, skin, some, wayOut, without } from './surface';
import {
  about,
  after,
  between,
  by,
  cross,
  dot,
  length,
  minus,
  plus,
  toAxes,
  unit,
  type V3,
} from './turns';

const UP: V3 = [0, 1, 0];
/** From the middle of a membrane of large lipids to where swimmers stop. */
const SKIN = 2.6;

/** Soft step from 0 to 1 between two places. */
const ramp = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// ── Inside a leaf ───────────────────────────────────────────────────────────

/** From the middle of one membrane of a sac to that of the other: 10.8 nm of water and 5.1. */
const SAC = 16;
/** From one sac to the next: 21.1 nm of sac and 3.2 between them. */
const PITCH = 24.3;

export function chloroplast(structures: Structures, seed: number): Built {
  const size = [270, 172, 116] as const;
  const [, , d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const spin = () => about(UP, 2 * Math.PI * random());

  // Five round sacs, cut through the middle. From some, sheets lead on to the next stack.
  const [discX, discZ, wide] = [-30, d / 2, 90];
  const heights = [-2, -1, 0, 1, 2].map((k) => k * PITCH - 8);
  const sheets: readonly (readonly [disc: number, side: 1 | -1, rise: number, back: number])[] = [
    [3, 1, 14, -34],
    [1, 1, -8, -18],
    [2, -1, 0, -6],
  ];
  const R = SAC / 2;
  const sheetHeight = ([disc, side, rise]: (typeof sheets)[number], x: number, z: number) =>
    heights[disc]! +
    rise * ramp(wide - 14, wide + 80, side * (x - discX)) +
    2.5 * ramp(wide, wide + 40, side * (x - discX)) * Math.sin(z / 21 + disc);
  const exact: Body = (x, y, z) => {
    const out = Math.max(Math.hypot(x - discX, z - discZ) - (wide - R), 0);
    let least = Infinity;
    for (let k = 0; k < heights.length; k++) {
      const up = Math.abs(y - heights[k]!);
      let here = Math.hypot(out, up) - R;
      // Sheets are only near their own sac.
      for (const sheet of sheets) {
        if (sheet[0] !== k) continue;
        const side = Math.max(sheet[1] * (discX + sheet[1] * 40 - x), sheet[3] + R - z, 0);
        const flat = Math.hypot(side, y - sheetHeight(sheet, x, z)) - R;
        here = merged(here, flat, 5);
      }
      least = Math.min(least, here);
    }
    return least;
  };
  const body = remembered(exact, size);
  const spots = skin(body, size, 1.8, random);

  // What is pressed against the next sac, and what looks out into the open.
  const flat = spots.filter(({ normal }) => Math.abs(normal[1]) > 0.96);
  const reach = ({ at, normal }: Spot, by_: number) => body(...plus(at, by(normal, by_)));
  const inBox = ({ at }: Spot, rim: number) => at.every((x, k) => Math.abs(x) < size[k]! / 2 - rim);
  const pressed = flat.filter((spot) => reach(spot, 8.3) < 2.5 && inBox(spot, 3));
  const open = flat.filter((spot) => reach(spot, 21) > 19 && inBox(spot, 9));

  // Machines that catch light lie side by side in the stack, more or less in rows.
  const area = (list: readonly Spot[]) => (list.length / spots.length) * areaOf(spots.length, 1.75);
  const layerOf = ({ at, normal }: Spot) => Math.round(at[1] / 4) * 2 + (normal[1] > 0 ? 1 : 0);
  const lie = (spot: Spot) => 0.5 + 1.1 * Math.sin(layerOf(spot) * 2.3);
  const catchers = some(
    pressed,
    Math.round((1415 * area(pressed)) / 1e6),
    random,
    (spot, chosen) => {
      const turn = lie(spot);
      return chosen.every((other) => {
        if (layerOf(other) !== layerOf(spot)) return true;
        const [x, , z] = minus(spot.at, other.at);
        const along = x * Math.sin(turn) + z * Math.cos(turn);
        const across = x * Math.cos(turn) - z * Math.sin(turn);
        return Math.hypot(along / 24, across / 16) > 1;
      });
    },
  );
  const links = some(
    pressed,
    Math.round((446 * area(pressed)) / 1e6),
    random,
    (spot, chosen) => clearOf(spot, chosen, 15) && clearOf(spot, catchers, 12.5),
  );
  const stand = ({ normal }: Spot, turn: number) =>
    after(between(UP, normal), about(UP, normal[1] > 0 ? turn : -turn));
  for (const spot of catchers) {
    const crooked = lie(spot) + 0.25 * (random() - 0.5);
    builder.add('photosystem2', spot.at, stand(spot, crooked), { membrane: true });
  }
  for (const spot of links) {
    builder.add('cytochromeB6f', spot.at, stand(spot, 6 * random()), { membrane: true });
  }
  const motors = some(open, 24, random, (spot, chosen) => clearOf(spot, chosen, 24));
  for (const spot of motors) {
    builder.add('synthaseLeaf', spot.at, after(between(UP, spot.normal), spin()), {
      membrane: true,
    });
  }
  const openLinks = some(
    open,
    12,
    random,
    (spot, chosen) => clearOf(spot, chosen, 24) && clearOf(spot, motors, 14),
  );
  for (const spot of openLinks) {
    builder.add('cytochromeB6f', spot.at, stand(spot, 6 * random()), { membrane: true });
  }
  const others = [...motors, ...openLinks];
  const second = some(
    open,
    110,
    random,
    (spot, chosen) => clearOf(spot, chosen, 17.5) && clearOf(spot, others, 14.5),
  );
  for (const spot of second) {
    builder.add('photosystem1', spot.at, stand(spot, 6 * random()), { membrane: true });
  }
  builder.addShape('leafLipid', largeLipid(1.12));
  addLipids(builder, spots, { molecule: 'thylakoid', shape: 'leafLipid' });

  // A drop of oil, resting on a sheet.
  const drop: V3 = [101, sheetHeight(sheets[0]!, 101, 8) + R + 22.5, 8];
  const ball: Body = (x, y, z) => Math.hypot(x - drop[0], y - drop[1], z - drop[2]) - 18.5;
  builder.addShape('dropLipid', largeLipid(1.05));
  for (const { at, normal } of skin(ball, size, 1.85, random)) {
    builder.add('plastoglobule', at, between(UP, normal), {
      shape: 'dropLipid',
      joined: true,
      tremble: 0.2,
      solid: false,
    });
  }

  const stroma: Room = (x, y, z) => Math.min(body(x, y, z), ball(x, y, z)) - SKIN;
  return builder.finish([
    {
      room: stroma,
      usual: 0.3,
      known: [
        ['rubisco', 300_000],
        ['ribosome70', 600],
      ],
      rest: [
        ['malate', 0.6],
        ['adk', 0.4],
      ],
    },
    {
      room: (x, y, z) => -body(x, y, z) - SKIN,
      usual: 0.009,
      known: [],
      rest: [['plastocyanin', 1]],
      stays: true,
    },
  ]);
}

/** Area that spots cover, in square nanometres, if none is nearer to another than `apart`. */
const areaOf = (count: number, apart: number) => (count * apart * apart) / 0.72;

// ── A whole mitochondrion ───────────────────────────────────────────────────

const OUTSIDE = 109;
const INSIDE = 87;
/** Half of the straight part. */
const LONG = 38;
/** Half the way through a fold. */
const FOLD = 7.7;

export function mitochondrion(structures: Structures, seed: number): Built {
  const size = [286, 214, 116] as const;
  const [, , d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const front = d / 2;
  /** From the line through the middle. It lies in the plane of the cut. */
  const middleTo = (x: number, y: number, z: number) =>
    Math.hypot(Math.max(0, Math.abs(x) - LONG), y, z - front);

  // Folds hang from above and stand up from below, in turns.
  const folds = [-82, -41, 0, 41, 82].map((x, k) => ({
    x,
    from: k % 2 ? -1 : 1,
    /** How far each goes past the middle. */
    past: [26, 44, 38, 46, 24][k]!,
    bend: 4 + 2 * Math.sin(3 * k),
    phase: 1.7 * k,
  }));
  type Fold = (typeof folds)[number];
  const sheetX = ({ x, bend, phase }: Fold, y: number, z: number) =>
    x + bend * Math.sin(y / 34 + phase) + 3 * Math.sin((z - front) / 27 + phase);
  /** How far beyond the rim of a fold, within its sheet. */
  const rim = (fold: Fold, x: number, y: number, z: number) =>
    // The corner between both parts of the rim is round.
    -merged(-(middleTo(x, y, z) - (INSIDE - 21)), -(-fold.from * y - fold.past), 34);
  const inFold = (fold: Fold, x: number, y: number, z: number) => {
    const off = 0.93 * (x - sheetX(fold, y, z));
    if (Math.abs(off) > 24) return Math.abs(off) - FOLD;
    const sheet = Math.hypot(Math.max(0, rim(fold, x, y, z)), off) - FOLD;
    // The neck, through which the fold is open to the space between the two skins.
    const neck =
      Math.hypot(Math.max(0, Math.abs(z - front) - 15, 40 - fold.from * y), off) - (FOLD - 0.7);
    return merged(sheet, neck, 9);
  };
  /** What the inner membrane encloses, without the folds. */
  const exact: Body = (x, y, z) => {
    let least = Infinity;
    for (const fold of folds) least = Math.min(least, inFold(fold, x, y, z));
    return without(middleTo(x, y, z) - INSIDE, least, 9);
  };
  const matrix = remembered(exact, size);
  const outer: Body = (x, y, z) => middleTo(x, y, z) - OUTSIDE;

  // Pairs of motors along the rims of the folds.
  const motors: Spot[] = [];
  for (const fold of folds) {
    // The rim, as a line in the sheet: down from the back of the neck and along to the front.
    const line: V3[] = [];
    const around = 200;
    for (let k = 0; k <= around; k++) {
      const angle = (Math.PI * k) / around;
      // From the middle of the sheet outwards, until the rim is reached.
      const way: V3 = [0, -fold.from * Math.cos(angle), -Math.sin(angle)];
      const start: V3 = [fold.x, 0, front];
      let [near, away] = [0, 120];
      for (let n = 0; n < 24; n++) {
        const half = (near + away) / 2;
        const [, y, z] = plus(start, by(way, half));
        if (rim(fold, sheetX(fold, y, z), y, z) < 0) near = half;
        else away = half;
      }
      const [, y, z] = plus(start, by(way, near));
      if (fold.from * y < 46) line.push([sheetX(fold, y, z), y, z]);
    }
    const curve = curveThrough(line, 0.5);
    for (let i = 13; i < curve.length - 10; i += 25) {
      const at = curve[i]!;
      const along = unit(minus(curve[i + 3]!, curve[i - 3]!));
      const across: V3 = unit(minus([1, 0, 0], by(along, along[0])));
      let out = cross(along, across);
      if (dot(out, minus(at, [at[0], 0, front])) < 0) out = by(out, -1);
      const place = plus(at, by(out, FOLD * Math.SQRT1_2));
      motors.push({ at: place, normal: out });
      builder.add('synthasePair', place, toAxes(across, out), { membrane: true });
    }
  }

  const spots = skin(matrix, size, 1.95, random);
  // The chain that burns food is on the flat sides. Its machines reach into the matrix.
  const into = spots.map(({ at, normal }): Spot => ({ at, normal: by(normal, -1) }));
  const sides = into.filter(
    ({ at, normal }) =>
      Math.abs(normal[0]) > 0.85 &&
      matrix(...plus(at, by(normal, 9))) < -8 &&
      middleTo(...at) < INSIDE - 12 &&
      front - at[2] > 7,
  );
  const placed: Spot[] = [];
  for (const [id, many, apart] of [
    ['complex1', 36, 21],
    ['complex3', 44, 16.5],
    ['complex4', 50, 14],
  ] as const) {
    const here = some(
      sides,
      many,
      random,
      (spot, chosen) =>
        clearOf(spot, chosen, apart) &&
        clearOf(spot, placed, apart - 1) &&
        clearOf(spot, motors, 19),
    );
    for (const spot of here) {
      const turn = after(between(UP, spot.normal), about(UP, 2 * Math.PI * random()));
      builder.add(id, spot.at, turn, { membrane: true });
    }
    placed.push(...here);
  }

  const coat = skin(outer, size, 1.95, random);
  const gates = some(coat, 26, random, (spot, chosen) => clearOf(spot, chosen, 26));
  const holes = some(
    coat,
    260,
    random,
    (spot, chosen) => clearOf(spot, chosen, 8) && clearOf(spot, gates, 9),
  );
  for (const [id, list] of [
    ['tom', gates],
    ['porin', holes],
  ] as const) {
    for (const spot of list) {
      const turn = after(between(UP, spot.normal), about(UP, 2 * Math.PI * random()));
      builder.add(id, spot.at, turn, { membrane: true });
    }
  }
  builder.addShape('foldLipid', largeLipid(1.08));
  addLipids(builder, spots, { shape: 'foldLipid' });
  addLipids(builder, coat, { molecule: 'outerSkin', shape: 'foldLipid' });

  return builder.finish([
    {
      room: (x, y, z) => -matrix(x, y, z) - SKIN,
      usual: 0.22,
      known: [],
      rest: [
        ['citrate', 0.4],
        ['malate', 0.4],
        ['adk', 0.2],
      ],
    },
    {
      room: (x, y, z) => Math.min(-outer(x, y, z), matrix(x, y, z)) - SKIN,
      usual: 0.013,
      known: [],
      rest: [['cytc', 1]],
      stays: true,
    },
  ]);
}

// ── Where two nerve cells meet ──────────────────────────────────────────────

/** From the middle of a vesicle to the middle of its skin. */
const BUBBLE = 18.8;

export function synapse(structures: Structures, seed: number): Built {
  const size = [300, 250, 120] as const;
  const [w, h, d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const front = d / 2;
  /** The middle of the gap. The receiving side bulges into the sending one. */
  const gapAt = (x: number, z: number) =>
    -30 - 30 * (x / (w / 2)) ** 2 + 3 * Math.sin(x / 31 + 1) + 2.5 * Math.sin(z / 23);
  const steep = (x: number) => 1 / Math.hypot(1, (60 * x) / (w / 2) ** 2);
  /** The gap is 24 nm wide, from skin to skin. */
  const HALF_GAP = 14;

  // One bubble has just joined the skin of the cell and is open to the gap.
  const joining: V3 = [4, gapAt(4, front) + HALF_GAP + 16.5, front];
  const inBubble: Body = (x, y, z) => length(minus([x, y, z], joining)) - BUBBLE;
  /** Positive inside of the sending cell. */
  const sender: Body = remembered(
    (x, y, z) => merged((y - gapAt(x, z) - HALF_GAP) * steep(x), inBubble(x, y, z), 9),
    size,
  );
  /** Positive inside of the receiving one. */
  const receiver: Body = (x, y, z) => (gapAt(x, z) - HALF_GAP - y) * steep(x);

  // Bubbles that wait: some at the skin, and more behind them.
  const bubbles: V3[] = [];
  const isRoom = (at: V3) =>
    length(minus(at, joining)) > 45 && bubbles.every((one) => length(minus(at, one)) > 44.5);
  const docked: V3[] = [];
  for (const [x, z] of [
    [-52, 34],
    [56, 28],
    [-22, -12],
    [34, -26],
    [-84, -20],
    [92, -14],
  ] as const) {
    // As near to the skin as the hooks between them let it.
    let y = gapAt(x, z) + HALF_GAP + BUBBLE;
    while (sender(x, y, z) < BUBBLE + 7) y += 0.5;
    const at: V3 = [x, y, z];
    if (!isRoom(at)) continue;
    bubbles.push(at);
    docked.push(at);
  }
  // Two are cut open by the front.
  for (const at of [
    [-42, 74, front - 2],
    [62, 62, front - 1],
  ] as V3[]) {
    if (isRoom(at)) bubbles.push(at);
  }
  for (let k = 0; k < 30_000 && bubbles.length < 25; k++) {
    const at: V3 = [
      (random() - 0.5) * (w - 44),
      -20 + random() * (h / 2 - 2),
      (random() - 0.5) * (d - 43),
    ];
    if (at[1] < h / 2 - 22 && sender(...at) > BUBBLE + 9 && isRoom(at)) bubbles.push(at);
  }
  const toBubbles = (x: number, y: number, z: number) => {
    let least = Infinity;
    for (const at of bubbles) least = Math.min(least, Math.hypot(x - at[0], y - at[1], z - at[2]));
    return least - BUBBLE;
  };

  const allBubbles = remembered(toBubbles, size);

  // One pump on each bubble, where there is room for it, and hooks all over.
  bubbles.forEach((at, i) => {
    let [best, most] = [UP, -Infinity];
    for (let k = 0; k < 80; k++) {
      const way = unit([random() - 0.5, random() - 0.5, random() - 0.5]);
      const tip = plus(at, by(way, BUBBLE + 14));
      const room = Math.min(
        sender(...tip),
        ...bubbles.filter((_, j) => j !== i).map((other) => length(minus(tip, other)) - BUBBLE),
        ...size.map((x, n) => x / 2 - Math.abs(tip[n]!)),
        9,
      );
      const score = room + 2 * way[2];
      if (score > most) [best, most] = [way, score];
    }
    if (most > 2) {
      builder.add('vatpase', plus(at, by(best, BUBBLE)), between(UP, best), { membrane: true });
    }
    const hooks: Beads = [];
    for (let k = 0; k < 44; k++) {
      const way = unit([random() - 0.5, random() - 0.5, random() - 0.5]);
      if (most > 2 && dot(way, best) > 0.86) continue;
      const from = plus(at, by(way, BUBBLE + 2.4));
      if (Math.abs(from[2]) > front - 1) continue;
      hooks.push(
        ...wander(from, way, 7, random, {
          step: 0.8,
          radius: 0.55,
          stiff: 0.6,
          inside: (p) => length(minus(p, at)) > BUBBLE + 2.4 && Math.abs(p[2]) < front,
        }),
      );
    }
    builder.addOwn('hooks', `hooks${i}`, hooks, { solid: false, tremble: 0.3 });
  });

  // Bundles that hold the nearest ones to the skin, around where each would touch it.
  for (const at of docked) {
    const down = by(wayOut(sender, [at[0], at[1] - BUBBLE, at[2]]), -1);
    const touch = plus(at, by(down, BUBBLE + 3.4));
    const side = unit(cross(down, [0.3, 0, 1]));
    const other = cross(down, side);
    for (let k = 0; k < 6; k++) {
      const angle = (k * Math.PI) / 3 + 0.3;
      const out = plus(by(side, Math.cos(angle)), by(other, Math.sin(angle)));
      const along = unit(plus(out, by(down, -0.25)));
      const up = unit(minus(by(down, -1), by(along, -dot(down, along))));
      builder.add('snare', plus(touch, by(out, 9)), toAxes(along, up));
    }
  }

  // Gates for calcium near those, and catchers on the other side.
  const senderSpots = skin(sender, size, 1.75, random);
  const nearDocked = senderSpots.filter(
    ({ at, normal }) =>
      normal[1] > 0.8 &&
      length(minus(at, joining)) > 40 &&
      docked.some((one) => Math.hypot(at[0] - one[0], at[2] - one[2]) < 27),
  );
  for (const { at, normal } of some(nearDocked, 16, random, (spot, chosen) =>
    clearOf(spot, chosen, 17),
  )) {
    const turn = after(between(UP, by(normal, -1)), about(UP, 6 * random()));
    builder.add('calcium', at, turn, { membrane: true });
  }
  const receiverSpots = skin(receiver, size, 1.75, random).map(({ at, normal }): Spot => ({
    at,
    normal: by(normal, -1),
  }));
  const middle_ = receiverSpots.filter(
    ({ at }) => Math.abs(at[0]) < 92 && Math.abs(at[2]) < front - 7,
  );
  const catchers = some(middle_, 44, random, (spot, chosen) => clearOf(spot, chosen, 14.5));
  for (const { at, normal } of catchers) {
    const turn = after(between(UP, normal), about(UP, 6 * random()));
    builder.add('ampa', at, turn, { membrane: true });
  }
  builder.addShape('nerveLipid', largeLipid(0.98));
  addLipids(builder, senderSpots, { shape: 'nerveLipid' });
  addLipids(builder, receiverSpots, { shape: 'nerveLipid' });
  addLipids(builder, skin(allBubbles, size, 1.75, random), {
    molecule: 'vesicle',
    shape: 'nerveLipid',
  });

  // The messenger: in the bubbles that are open to view, and pouring out of the one that has joined.
  const drops: Beads = [];
  const bell = () => random() + random() + random() - 1.5;
  for (const at of bubbles) {
    if (at[2] < front - 8) continue;
    for (let k = 0; k < 420; k++) {
      const p = plus(at, [38 * (random() - 0.5), 38 * (random() - 0.5), -19 * random()]);
      if (length(minus(p, at)) < BUBBLE - 3 && p[2] < front) drops.push([...p, 0.62, 0]);
    }
  }
  for (let k = 0; k < 2600 && drops.length < 2400; k++) {
    const p = plus(joining, [46 * bell(), -20 + 17 * bell() + 4, -34 * Math.abs(bell())]);
    if (p[2] > front || sender(...p) > -3 || receiver(...p) > -3) continue;
    drops.push([...p, 0.62, 1]);
  }
  for (let k = 0; k < 900; k++) {
    const p = plus(joining, [38 * (random() - 0.5), 38 * (random() - 0.5), -19 * random()]);
    if (inBubble(...p) < -3) drops.push([...p, 0.62, 2]);
  }
  builder.addOwn('messenger', 'messenger', drops, { solid: false, tremble: 0.6 });

  // A mesh under the catchers holds them in place.
  const mesh: Beads = [];
  for (let k = 0; k < 230; k++) {
    const x = 176 * (random() - 0.5);
    const z = d * (random() - 0.5);
    const y = gapAt(x, z) - HALF_GAP - 5 - 20 * random();
    mesh.push(
      ...wander([x, y, z], [random() - 0.5, 0.3 * (random() - 0.5), random() - 0.5], 34, random, {
        step: 1,
        radius: 0.8,
        stiff: 0.5,
        inside: (p) => {
          const deep = receiver(...p);
          return deep > 3.2 && deep < 27 && Math.abs(p[2]) < front - 1 && Math.abs(p[0]) < 98;
        },
      }),
    );
  }
  builder.addOwn('scaffold', 'scaffold', mesh, { solid: false, tremble: 0.2 });

  // Actin in the receiving side.
  const fibre = structures.actin!.marks as Record<'turn' | 'rise', number>;
  for (const [from, to] of [
    [
      [-88, -124, -8],
      [-34, -72, 22],
    ],
    [
      [-26, -124, -34],
      [8, -76, -12],
    ],
    [
      [40, -124, 24],
      [14, -78, 34],
    ],
    [
      [104, -124, -16],
      [50, -74, -30],
    ],
  ] as [V3, V3][]) {
    const way = unit(minus(to, from));
    const along = toAxes(unit(cross(way, [0, 0, 1])), way);
    const many = Math.floor(length(minus(to, from)) / fibre.rise);
    for (let i = 0; i < many; i++) {
      const at = plus(from, by(way, i * fibre.rise));
      if (Math.abs(at[1]) > h / 2 - 2) continue;
      builder.add('actin', at, after(along, about(UP, i * fibre.turn)), { tremble: 0.08 });
    }
  }

  const sending: Room = (x, y, z) => Math.min(sender(x, y, z), allBubbles(x, y, z)) - SKIN;
  const receiving: Room = (x, y, z) => receiver(x, y, z) - SKIN;
  return builder.finish([{ ...inAnimalCell(sending), usual: 0.1 }, inAnimalCell(receiving)]);
}
