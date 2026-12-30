import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { type Beads, wander } from './curves';
import { onTheWay, type Pose, wobble } from './film';
import { inBacterium } from './places';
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
  type Q,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/**
 * A box of protein in a bacterium that lives on sulphur, with a piece cut out of its front. The
 * wall is a tiling of six-sided plates over the twenty faces, with a five-sided one at each corner.
 */

const SIZE = [230, 164, 132] as const;
const UP: V3 = [0, 1, 0];

/** From one plate to the next: 6.5 to 6.6 nm in small shells. And how many steps an edge has. */
const APART = 6.6;
const STEPS = 10;
const EDGE = APART * STEPS;
const GOLDEN = (1 + Math.sqrt(5)) / 2;
/** From the middle of the box to the middle of a face. */
const INSIDE = (GOLDEN ** 2 / (2 * Math.sqrt(3))) * EDGE;

/** What lies to the left of the first and in front of the second is taken out. */
const OPEN = { x: 24, z: 3 } as const;
const isShown = ([x, , z]: V3): boolean => x > OPEN.x || z < OPEN.z;

/** Counted in tomograms of this species: 274, give or take 72. */
const RUBISCOS = 274;
/** Between neighbours in a string, and between strings, which wind about each other. */
const STACK = 10.9;
const STRINGS = 12.6;
const TILT = (8 * Math.PI) / 180;
const TWIST = (7.3 * Math.PI) / 180;
/** Loose ones keep this far from each other, and all of them from the wall. */
const LOOSE = 12.1;
const FROM_WALL = 8.4;

const LINKERS = 440;

/** When each step begins, as a part of the loop. */
export const CARBOXYSOME_STEPS = [0, 0.24, 0.46, 0.72] as const;

interface Face {
  readonly corners: readonly [V3, V3, V3];
  readonly normal: V3;
  readonly middle: V3;
}

const CORNERS: readonly V3[] = [-1, 1].flatMap((a) =>
  [-GOLDEN, GOLDEN].flatMap((b): V3[] => [
    by([0, a, b], EDGE / 2),
    by([a, b, 0], EDGE / 2),
    by([b, 0, a], EDGE / 2),
  ]),
);

const FACES: readonly Face[] = CORNERS.flatMap((a, i) =>
  CORNERS.slice(i + 1).flatMap((b, j) =>
    CORNERS.slice(i + j + 2).flatMap((c): Face[] => {
      const isEdge = (p: V3, q: V3) => Math.abs(length(minus(p, q)) - EDGE) < 0.01;
      if (!isEdge(a, b) || !isEdge(b, c) || !isEdge(a, c)) return [];
      const middle = by(plus(plus(a, b), c), 1 / 3);
      return [{ corners: [a, b, c], normal: unit(middle), middle }];
    }),
  ),
);

/** How far a place is outside of the wall. Negative inside. */
const outside = (x: number, y: number, z: number): number => {
  let most = -Infinity;
  for (const { normal } of FACES) most = Math.max(most, dot(normal, [x, y, z]));
  return most - INSIDE;
};

interface Tile {
  readonly at: V3;
  readonly normal: V3;
  readonly turn: Q;
}

/** Every plate of the wall. Those on an edge belong to both faces, and lean halfway. */
function tiles(): Tile[] {
  const known = new Map<string, { at: V3; normal: V3; along: V3 }>();
  for (const { corners, normal } of FACES) {
    const [a, b, c] = corners;
    for (let i = 0; i <= STEPS; i++) {
      for (let j = 0; i + j <= STEPS; j++) {
        const k = STEPS - i - j;
        if (Math.max(i, j, k) === STEPS) continue;
        const at = by(plus(plus(by(a, i), by(b, j)), by(c, k)), 1 / STEPS);
        const key = at.map((x) => Math.round(x * 10)).join(' ');
        const one = known.get(key);
        const along = i === 0 ? minus(c, b) : j === 0 ? minus(c, a) : minus(b, a);
        known.set(key, { at, along, normal: one ? plus(one.normal, normal) : normal });
      }
    }
  }
  return [...known.values()].map(({ at, normal, along }) => {
    const up = unit(normal);
    return { at, normal: up, turn: toAxes(unit(along), up) };
  });
}

/** Places for rubisco: strings in the middle, and loose ones pushed apart until they fit. */
function packed(random: () => number, taken: readonly V3[]): { at: V3; turn: Q }[] {
  const inStrings: { at: V3; turn: Q }[] = [];
  for (let a = -2; a <= 2; a++) {
    for (let b = -2; b <= 2; b++) {
      if (Math.abs(a + b) > 2) continue;
      const [y, z] = [STRINGS * (a + b / 2), STRINGS * (Math.sqrt(3) / 2) * b];
      const far = Math.hypot(y, z);
      const lean = Math.atan((far / STRINGS) * Math.tan(TILT));
      const start = random();
      const many = far < 1 ? 7 : far < 15 ? 6 : 5;
      for (let k = 0; k < many; k++) {
        const x = (k - (many - 1) / 2 + 0.5 * (start - 0.5)) * STACK * Math.cos(lean);
        const turn = about([1, 0, 0], (x * Math.tan(TILT)) / STRINGS);
        const at = turned(turn, [x, y, z]);
        const around = far < 1 ? ([0, 1, 0] as V3) : unit(cross([1, 0, 0], [0, at[1], at[2]]));
        const way = plus(by([1, 0, 0], Math.cos(lean)), by(around, Math.sin(lean)));
        inStrings.push({
          at,
          turn: after(between(UP, way), about(UP, k * TWIST + 0.12 * (random() - 0.5) + start)),
        });
      }
    }
  }
  const fixed = [...inStrings.map(({ at }) => at), ...taken];
  const loose: [number, number, number][] = [];
  while (loose.length < RUBISCOS - inStrings.length) {
    const p: V3 = [random() - 0.5, random() - 0.5, random() - 0.5].map(
      (x) => 2 * INSIDE * x,
    ) as unknown as V3;
    if (outside(...p) > -FROM_WALL || fixed.some((o) => length(minus(p, o)) < 7)) continue;
    loose.push([...p]);
  }
  const push = (p: number[], o: readonly number[], share: number, back?: number[]) => {
    const [x, y, z] = [p[0]! - o[0]!, p[1]! - o[1]!, p[2]! - o[2]!];
    const far = Math.sqrt(x * x + y * y + z * z);
    if (far >= LOOSE || far === 0) return;
    const more = ((LOOSE - far) / far) * share;
    [p[0], p[1], p[2]] = [p[0]! + x * more, p[1]! + y * more, p[2]! + z * more];
    if (back)
      [back[0], back[1], back[2]] = [back[0]! - x * more, back[1]! - y * more, back[2]! - z * more];
  };
  for (let round = 0; round < 240; round++) {
    loose.forEach((p, i) => {
      for (let j = 0; j < i; j++) push(p, loose[j]!, 0.5, loose[j]);
      for (const o of fixed) push(p, o, 1);
      for (const { normal } of FACES) {
        const over = dot(normal, p) - INSIDE + FROM_WALL;
        if (over > 0) for (let n = 0; n < 3; n++) p[n]! -= normal[n]! * over;
      }
    });
  }
  const anyWay = () => unit([random() - 0.5, random() - 0.5, random() - 0.5]);
  return [
    ...inStrings,
    ...loose.map((at) => ({ at: at as V3, turn: about(anyWay(), 6.28 * random()) })),
  ];
}

/** Small molecules, drawn far too large. Part 1 is oxygen or phosphate, part 2 the new carbon. */
const SMALL: Readonly<Record<string, Beads>> = {
  bicarbonate: [
    [0, 0, 0, 1, 0],
    ...[0, 1, 2].map((k): Beads[number] => {
      const angle = (2 * Math.PI * k) / 3 + Math.PI / 2;
      return [1.35 * Math.cos(angle), 1.35 * Math.sin(angle), 0, 0.95, 1];
    }),
  ],
  boxGas: [
    [0, 0, 0, 1, 0],
    [1.4, 0, 0, 0.95, 1],
    [-1.4, 0, 0, 0.95, 1],
  ],
  openSugar: [
    ...[-2, -1, 0, 1, 2].map((k): Beads[number] => [1.15 * k, k % 2 ? 0.35 : -0.35, 0, 0.85, 0]),
    [-3.6, 0.4, 0, 1.15, 1],
    [3.6, 0.4, 0, 1.15, 1],
  ],
  halfSugar: [
    ...[-1, 0, 1].map((k): Beads[number] => [1.15 * k, k ? 0.35 : -0.35, 0, 0.85, 0]),
    [2.5, -0.2, 0, 1.15, 1],
  ],
};

/** So much larger still, or nobody would find them beside the whole box. */
const LARGER = 1.35;
/** How many rounds go on besides the one that the name tags follow. */
const OTHERS = 34;

/** A round of the work: in, made into gas, caught, and out. Times are parts of the loop. */
interface Round {
  /** Ways in for the bicarbonate and the sugar, and out for both halves. */
  readonly doors: readonly [Tile, Tile, Tile, Tile];
  readonly maker: V3;
  readonly catcher: number;
  readonly enters: number;
  readonly gas: number;
  readonly caught: number;
  readonly splits: number;
  readonly leaves: number;
}

export function carboxysome(structures: Structures, seed: number): Built {
  const builder = new Builder(structures, SIZE, [true, true, true], seed);
  const { random } = builder;
  const anyWay = () => unit([random() - 0.5, random() - 0.5, random() - 0.5]);
  const anyTurn = () => about(anyWay(), 6.28 * random());

  // ── The wall ──────────────────────────────────────────────────────────────
  const wall = tiles().filter(({ at }) => isShown(at));
  /** On the upper left face, whose middle lies where the box is cut. */
  const front = FACES.filter(({ middle }) => Math.abs(middle[2]) < 1 && middle[1] > 0).sort(
    (a, b) => a.middle[0] - b.middle[0],
  )[0]!;
  const nearest = <T extends { readonly at: V3 }>(list: readonly T[], to: V3): T =>
    list.reduce((a, b) => (length(minus(a.at, to)) <= length(minus(b.at, to)) ? a : b));
  const right = unit(cross(front.normal, [0, 0, 1]));
  const heroDoor = nearest(wall, plus(front.middle, by(right, -11)));
  for (const tile of wall) {
    if (tile !== heroDoor) builder.add('boxPlate', tile.at, tile.turn, { tremble: 0.05 });
  }
  // This one is cut in half, so that one sees what goes through it.
  const plate = structures.boxPlate!;
  const half: Beads = [];
  plate.parts.forEach((part, i) => {
    const [x, y, z, r] = plate.beads.subarray(4 * i, 4 * i + 4) as unknown as Beads[number];
    if (turned(heroDoor.turn, [x, y, z])[2] < 0.1) half.push([x, y, z, r, part]);
  });
  builder.addShape('halfPlate', half);
  builder.add('boxPlate', heroDoor.at, heroDoor.turn, { shape: 'halfPlate', tremble: 0.05 });

  const above = structures.boxCorner!.marks.above as number;
  /** Five plates around a corner make a low tent, and it sits a little under the tip. */
  const sunk = APART / (2 * Math.sin(Math.PI / 5) * GOLDEN) - above;
  for (const corner of CORNERS) {
    if (!isShown(corner)) continue;
    const up = unit(corner);
    const next = CORNERS.find((one) => Math.abs(length(minus(one, corner)) - EDGE) < 0.01)!;
    const along = minus(next, corner);
    const x = unit(minus(along, by(up, dot(along, up))));
    builder.add('boxCorner', minus(corner, by(up, sunk)), toAxes(x, up), { tremble: 0.05 });
  }

  // ── What makes the gas, one in the middle of each face ────────────────────
  const tall = structures.boxAnhydrase!.marks.tall as number;
  const makers = FACES.map((face) => ({
    at: minus(face.middle, by(face.normal, 1.8 + tall / 2)),
    turn: after(between(UP, by(face.normal, -1)), about(UP, 2.1 * random())),
  }));
  const seen = makers.filter(({ at }) => isShown(at));
  for (const { at, turn } of seen) builder.add('boxAnhydrase', at, turn, { tremble: 0.08 });
  const heroMaker = nearest(seen, front.middle);

  // ── Rubisco ───────────────────────────────────────────────────────────────
  const rubiscos = packed(
    random,
    makers.map(({ at }) => at),
  ).filter(({ at }) => isShown(at));
  /** Those at the cut, with nothing before them. */
  const open = rubiscos
    .map((one, i) => ({ ...one, i }))
    .filter(({ at }) => at[0] < OPEN.x - 6 && at[2] > OPEN.z - 9);
  const heroCatcher = nearest(open, plus(heroMaker.at, [15, -22, 0])).i;
  const isNear = ({ at }: { at: V3 }) => at[2] > OPEN.z - 9 && at[0] < OPEN.x;
  const catchers = [
    heroCatcher,
    ...open.map(({ i }) => i).filter((i) => i !== heroCatcher && random() < 0.6),
  ];

  // ── Small molecules come, change and go ───────────────────────────────────
  const rim = wall.filter(
    (tile) => tile !== heroDoor && tile.at[2] > OPEN.z - 7 && tile.at[0] < OPEN.x - 4,
  );
  const makersNear = seen.filter(isNear);
  const any = <T>(list: readonly T[]): T => list[Math.floor(list.length * random())]!;
  const heroOut = nearest(rim, [10, INSIDE + 8, 0]);
  const rounds: Round[] = [
    {
      doors: [heroDoor, nearest(rim, plus(heroDoor.at, by(right, 26))), heroOut, heroOut],
      maker: heroMaker.at,
      catcher: heroCatcher,
      enters: 0.16,
      gas: 0.335,
      caught: 0.56,
      splits: 0.69,
      leaves: 0.83,
    },
    ...Array.from({ length: OTHERS }, (_, n): Round => {
      // More of them early on, so that something comes in from the start.
      const enters = 0.035 + 0.475 * ((n + random()) / OTHERS) ** 1.4;
      const gas = enters + 0.09 + 0.05 * random();
      const caught = gas + 0.1 + 0.06 * random();
      const splits = caught + 0.06 + 0.03 * random();
      const catcher = catchers[1 + (n % (catchers.length - 1))]!;
      const { at } = rubiscos[catcher]!;
      const close = rim.filter((tile) => length(minus(tile.at, at)) < 62);
      const door = () => any(close.length ? close : rim);
      const first = door();
      return {
        doors: [first, door(), door(), door()],
        maker: nearest(makersNear, first.at).at,
        catcher,
        enters,
        gas,
        caught,
        splits,
        leaves: splits + 0.1 + 0.04 * random(),
      };
    }),
  ];
  /** In front of what is cut, where nothing hides it. */
  const before = ([x, y, z]: V3, off = 9): V3 => [x, y, Math.max(z + off, OPEN.z + 4)];
  /** Where it goes on its way through a plate: far out, before the hole, and behind it. */
  const through = ({ at, normal }: Tile): readonly [V3, V3, V3] => [
    plus(at, plus(by(normal, 15), [4 * (random() - 0.5), 0, 5])),
    plus(at, by(normal, 3.4)),
    plus(at, plus(by(normal, -5), [0, 0, 2])),
  ];
  type Keys = readonly (readonly [number, Pose])[];
  const inBy = (door: Tile, when: number, then: V3, arrives: number, lasts = 0.1): Keys => {
    const [far, near, past] = through(door);
    return [
      [when - lasts, { at: far, size: 0 }],
      [when - lasts + 0.02, { at: far }],
      [when - 0.02, { at: near }],
      [when + 0.02, { at: past }],
      [arrives - 0.015, { at: then }],
      [arrives, { at: then, size: 0 }],
    ];
  };
  const outBy = (door: Tile, from: V3, begins: number, when: number, off: V3): Keys => {
    const [far, near, past] = through(door);
    return [
      [begins, { at: from, size: 0 }],
      [begins + 0.015, { at: plus(from, off) }],
      [when - 0.02, { at: past }],
      [when + 0.02, { at: near }],
      [when + 0.075, { at: far }],
      [when + 0.095, { at: far, size: 0 }],
    ];
  };
  const paths: Record<string, Keys[]> = {
    bicarbonate: [],
    boxGas: [],
    openSugar: [],
    halfSugar: [],
  };
  for (const one of rounds) {
    const maker = before(one.maker, 9);
    const catcher = before(rubiscos[one.catcher]!.at, 8.5);
    const side = unit(minus(catcher, maker));
    const [first, second, third, fourth] = one.doors;
    paths.bicarbonate!.push(
      inBy(first, one.enters, plus(maker, by(right, -3)), one.gas, Math.min(0.13, one.enters)),
    );
    paths.boxGas!.push([
      [one.gas, { at: maker, size: 0 }],
      [one.gas + 0.015, { at: plus(maker, by(side, 5)) }],
      [one.gas + 0.06, { at: plus(maker, plus(by(side, 13), [0, 0, 3])) }],
      [one.caught - 0.02, { at: plus(catcher, by(side, -3)) }],
      [one.caught, { at: catcher, size: 0 }],
    ]);
    const comes = one.caught - 0.07;
    paths.openSugar!.push(
      inBy(second, comes, plus(catcher, [3, 2, 0.5]), one.caught + 0.03, Math.min(0.1, comes)),
    );
    const apart = by(unit([random() - 0.5, random() - 0.5, 0]), 4);
    paths.halfSugar!.push(
      outBy(third, catcher, one.splits, one.leaves, apart),
      outBy(fourth, catcher, one.splits, one.leaves + 0.025, by(apart, -1)),
    );
  }
  for (const [id, list] of Object.entries(paths)) {
    builder.addShape(
      id,
      SMALL[id]!.map(([x, y, z, r, part]) => [
        LARGER * x,
        LARGER * y,
        LARGER * z,
        LARGER * r,
        part,
      ]),
    );
    const own = list.map((keys) => ({ keys, sway: wobble(random, 0.45), turn: anyTurn() }));
    const spin = own.map(() => ({ axis: anyWay(), times: random() < 0.5 ? 2 : -2 }));
    const poseOf = (i: number, t: number): Pose => {
      const { keys, sway, turn } = own[i]!;
      const { at, size } = onTheWay(keys, t);
      const { axis, times } = spin[i]!;
      return {
        at: plus(at, sway(t)),
        turn: after(about(axis, 2 * Math.PI * times * t), turn),
        size: size ?? 1,
      };
    };
    builder.act(id, (t) => own.map((_, i) => poseOf(i, t)));
    // The first one of each is the one that the name tags follow.
    builder.point(id, (t) => {
      const { at, size } = poseOf(0, t);
      return (size ?? 1) > 0.5 ? at : null;
    });
  }

  // ── Rubisco lights up while it works ──────────────────────────────────────
  const working = new Map<number, Round[]>();
  for (const one of rounds) {
    working.set(one.catcher, [...(working.get(one.catcher) ?? []), one]);
  }
  const { beads, parts } = structures.boxRubisco!;
  builder.addShape(
    'litRubisco',
    Array.from(parts, (_, i) => [
      ...(beads.subarray(4 * i, 4 * i + 4) as unknown as [number, number, number, number]),
      2,
    ]),
  );
  rubiscos.forEach(({ at, turn }, i) => {
    if (!working.has(i)) {
      builder.add('boxRubisco', at, turn, { tremble: 0.12, solid: false });
    }
  });
  const isLit = (i: number, t: number) =>
    working.get(i)!.some(({ caught, splits }) => t > caught && t < splits + 0.012);
  for (const lit of [false, true]) {
    builder.act(
      'boxRubisco',
      (t) =>
        [...working.keys()].map((i) => ({ ...rubiscos[i]!, size: isLit(i, t) === lit ? 1 : 0 })),
      { shape: lit ? 'litRubisco' : 'boxRubisco', again: lit, tremble: 0.12 },
    );
  }

  // ── Loose chains that hold rubisco at the wall ────────────────────────────
  const KINDS = 12;
  for (let k = 0; k < KINDS; k++) {
    builder.addShape(
      `linker${k}`,
      wander([0, 0, 0], [random() - 0.5, 0.4, random() - 0.5], 18, random, {
        step: 0.8,
        radius: 0.42,
        stiff: 0.45,
        inside: ([, y]) => y > 0 && y < 4.2,
      }),
    );
  }
  const all = tiles();
  for (let n = 0; n < LINKERS; n++) {
    const { at, normal } = any(all);
    const off = by(unit(cross(normal, anyWay())), 3.3);
    const foot = minus(plus(at, off), by(normal, 1.7));
    if (!isShown(foot)) continue;
    const turn = after(between(UP, by(normal, -1)), about(UP, 6.28 * random()));
    builder.add('boxLinker', foot, turn, {
      shape: `linker${n % KINDS}`,
      joined: true,
      tremble: 0.2,
      solid: false,
    });
  }

  const shownCorner = nearest(
    CORNERS.filter(isShown).map((at) => ({ at })),
    [-40, 50, 0],
  ).at;
  builder.point('corner', () => shownCorner);
  builder.point('wall', () => heroDoor.at);
  builder.point('anhydrase', () => before(heroMaker.at, 4));
  builder.point('rubisco', () => before(rubiscos[heroCatcher]!.at, 6));

  /** The bacterium around it. What is cut out stays empty. */
  const cytoplasm: Room = (x, y, z) => outside(x, y, z) - 2.4;
  return builder.finish([inBacterium(cytoplasm)]);
}
