import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import type { Beads } from './curves';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { type Body, merged, skin } from './surface';
import { about, after, by, OVER, plus, type Q, toAxes, unit, type V3 } from './turns';

const UP: V3 = [0, 1, 0];
/** From the middle of a membrane of large lipids to where swimmers stop. */
const SKIN = 2.6;

/** From one disc to the next: two membranes, what is between them, and the gap of 14 nm. */
const APART = 32;
/** From the middle of a disc to the middle of each of its membranes. */
const HALF = 5.7;
/** The rim is a hairpin whose outside curves with a radius of 12 nm. */
const RIM = 8.6;
/** A mouse has rods 1.4 µm wide. */
const ROD = 700;
/** Along the rim, from one pair to the next. */
const STEP = 4.1;
/** The outer two of the three rows lean this much. */
const LEAN = (63 * Math.PI) / 180;

const DISCS = 7;
const [W, H, D] = [280, 236, 200] as const;
/** The outermost edge of the discs, in the middle of the box. */
const EDGE = -88;
/** The middle of the skin of the cell: 25 nm of free space lie between. */
const COAT = EDGE - 25 - 3.4;

const bend = (z: number) => z ** 2 / (2 * ROD);
const heightOf = (k: number) => (k - (DISCS - 1) / 2) * APART;
/** Each disc is cut further back than the one below it, like stairs. */
const frontOf = (k: number) => D / 2 - 23 * k;

/** One disc, in the middle of its own height. */
const disc: Body = (x, y, z) => {
  const u = x - EDGE - bend(z) - 3.4 - RIM;
  return merged(Math.max(Math.abs(y) - HALF, -u), Math.hypot(u, y) - RIM, 4);
};

/** Discs in a rod of the eye, where light is caught. */
export function rod(structures: Structures, seed: number): Built {
  const size = [W, H, D] as const;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const inBox = (x: number) => x < W / 2 - 2.5;

  /** Pairs of rhodopsin stand in loose rows. Nothing else is as crowded as this membrane. */
  const LONG = 9.2;
  const WIDE = 6.9;
  const isOff = (at: V3, others: readonly V3[], apart: number) =>
    others.every((o) => Math.hypot(at[0] - o[0], at[2] - o[2]) >= apart);

  // What bridges the gaps, where there is a disc on both sides.
  const bridges: V3[][] = [];
  for (let k = 0; k < DISCS - 1; k++) {
    const list: V3[] = [];
    const area = (W / 2 - EDGE - 40) * (frontOf(k + 1) + D / 2);
    const many = Math.round((920 * area) / 1e6);
    for (let tries = 0; tries < 4000 && list.length < many; tries++) {
      const at: V3 = [
        EDGE + 40 + (W / 2 - EDGE - 48) * random(),
        heightOf(k) + APART / 2,
        -D / 2 + 6 + (frontOf(k + 1) + D / 2 - 12) * random(),
      ];
      if (isOff(at, list, 15)) list.push(at);
    }
    for (const at of list) {
      const turn = after(random() < 0.5 ? OVER : about(UP, 0), about(UP, 6 * random()));
      builder.add('pde6', at, turn, { tremble: 0.12 });
    }
    bridges.push(list);
  }

  /** One molecule that has just caught light, on a step that can be seen well. */
  const litDisc = 3;
  const lit: V3 = [-6, heightOf(litDisc) + HALF, frontOf(litDisc) - 5];
  builder.add('litRhodopsin', lit, about(UP, 0.25), { membrane: true });
  const bound = structures.transducin!;
  for (const [part, id] of ['activeAlpha', 'boundBetaGamma'].entries()) {
    const beads: Beads = [];
    bound.parts.forEach((kind, i) => {
      if (kind === part) {
        const [x, y, z, radius] = bound.beads.subarray(4 * i, 4 * i + 4) as unknown as [
          number,
          number,
          number,
          number,
        ];
        beads.push([x, y, z, radius, part === 0 ? 2 : kind]);
      }
    });
    builder.addShape(id, beads);
    builder.add('transducin', lit, about(UP, 0.25), { shape: id, tremble: 0.1, solid: false });
  }

  for (let k = 0; k < DISCS; k++) {
    for (const side of [1, -1] as const) {
      const y = heightOf(k) + side * HALF;
      const near = [...(side > 0 ? (bridges[k] ?? []) : (bridges[k - 1] ?? []))];
      const slant = 0.5 * (random() - 0.5) + (side > 0 ? 0.25 : -0.3);
      const [c, s] = [Math.cos(slant), Math.sin(slant)];
      const sites: V3[] = [];
      for (let i = -40; i <= 40; i++) {
        for (let j = -45; j <= 45; j++) {
          const a = (i + (j % 2 ? 0.5 : 0)) * LONG + 0.9 * (random() - 0.5);
          const b = j * WIDE + 0.9 * (random() - 0.5);
          const [x, z] = [30 + a * c - b * s, a * s + b * c];
          if (x < EDGE + bend(z) + 26 || !inBox(x + 3)) continue;
          if (z > frontOf(k) - 3 || z < -D / 2 + 3 || random() < 0.05) continue;
          const at: V3 = [x, y, z];
          if (!isOff(at, near, 5.5)) continue;
          if (k === litDisc && side > 0 && !isOff(at, [lit], 6.5)) continue;
          sites.push(at);
        }
      }
      const flip: Q = side > 0 ? about(UP, 0) : OVER;
      for (const at of sites) {
        const turn = -side * slant + 0.35 * (random() - 0.5);
        builder.add('rhodopsin', at, after(flip, about(UP, turn)), {
          membrane: true,
          solid: false,
          tremble: 0.1,
        });
        // About one transducin for every ten rhodopsins, on the outside of the disc.
        if (random() > 0.42 || !isOff(at, near, 9)) continue;
        if (k === litDisc && side > 0 && !isOff(at, [lit], 12)) continue;
        near.push(at);
        (side > 0 ? bridges[k] : bridges[k - 1])?.push(at);
        builder.add(
          'transducin',
          plus(at, [0, side * 2.4, 0]),
          after(flip, about(UP, 6 * random())),
          { tremble: 0.25 },
        );
      }
    }

    // Three rows of pairs hold the rim in its curve.
    for (const [row, lean] of [0, LEAN, -LEAN].entries()) {
      for (let z = -D / 2 + 2 + (row ? STEP / 2 : 0); z < frontOf(k) - 1; z += STEP) {
        const out: V3 = unit([-Math.cos(lean), Math.sin(lean), Math.cos(lean) * (z / ROD)]);
        const across: V3 = unit([Math.sin(lean), Math.cos(lean), 0]);
        const middle: V3 = [EDGE + bend(z) + 3.4 + RIM, heightOf(k), z];
        builder.add('rimPair', plus(middle, by(out, RIM)), toAxes(across, out), {
          membrane: true,
          solid: false,
        });
      }
    }
  }

  // Short ties hold the rims of neighbours together.
  const ties: Beads = [];
  for (let k = 0; k < DISCS - 1; k++) {
    for (let z = -D / 2 + 5; z < frontOf(k + 1) - 4; z += 7 + 7 * random()) {
      const x = EDGE + bend(z) + 15 + 14 * random();
      const [low, high] = [heightOf(k) + HALF + 3, heightOf(k + 1) - HALF - 3];
      const [dx, dz] = [5 * (random() - 0.5), 5 * (random() - 0.5)];
      for (let i = 0; i <= 11; i++) {
        const t = i / 11;
        ties.push([x + dx * t, low + (high - low) * t, z + dz * t, i % 4 === 0 ? 1.25 : 0.95, 0]);
      }
    }
  }
  builder.addOwn('rimTie', 'rimTies', ties, { tremble: 0.1 });

  // The skin of the cell, cut back further still so that the rims can be seen.
  const coatFront = (y: number) => {
    const k = Math.min(DISCS - 1, Math.max(0, Math.round(y / APART + (DISCS - 1) / 2)));
    return frontOf(k) - 104;
  };
  const gates: V3[] = [];
  for (let tries = 0; tries < 900 && gates.length < 16; tries++) {
    const [y, z] = [(H - 14) * (random() - 0.5), (D - 12) * (random() - 0.5)];
    if (z > coatFront(y) - 6) continue;
    const at: V3 = [COAT + bend(z), y, z];
    if (gates.some((o) => Math.hypot(o[1] - y, o[2] - z) < 24)) continue;
    gates.push(at);
    builder.add('rodChannel', at, after(toAxes([0, 1, 0], [1, 0, 0]), about(UP, 6 * random())), {
      membrane: true,
    });
  }

  builder.addShape('rodIon', [[0, 0, 0, 1.4]]);
  const nearLight = (at: V3) => Math.hypot(at[1] - lit[1], at[2] - lit[2]);
  for (const gate of gates.sort((a, b) => nearLight(a) - nearLight(b)).slice(0, 4)) {
    for (const x of [-4, 2, 8, 14]) {
      builder.add('rodIon', plus(gate, [x, 0, 0]), undefined, { solid: false });
    }
  }

  builder.addShape('rodLipid', largeLipid(1.24));
  const patches = [0, 1].map(() => skin(disc, [W, 26, D], 2.35, random));
  const spots = function* (): Generator<Spot> {
    for (let k = 0; k < DISCS; k++) {
      for (const { at, normal } of patches[k % 2]!) {
        if (at[2] < frontOf(k) && inBox(at[0])) yield { at: plus(at, [0, heightOf(k), 0]), normal };
      }
    }
  };
  addLipids(builder, spots(), { shape: 'rodLipid' });
  const coat = function* (): Generator<Spot> {
    for (const [y, z] of spread(H, D, 4.4, random)) {
      if (z < coatFront(y)) yield { at: [COAT + bend(z), y, z], normal: unit([-1, 0, z / ROD]) };
    }
  };
  addLipids(builder, coat(), { molecule: 'coat', shape: 'rodLipid' });

  return builder.finish([
    {
      // Between the discs, and between them and the skin.
      room: (x, y, z) => {
        const k = Math.min(DISCS - 1, Math.max(0, Math.round(y / APART + (DISCS - 1) / 2)));
        return Math.min(x - COAT - bend(z), disc(x, y - heightOf(k), z)) - SKIN;
      },
      usual: 0.0025,
      known: [],
      rest: [['arrestin', 1]],
    },
  ]);
}
