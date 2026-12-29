import { type Structures, VOLUME } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built, type Filling } from './build';
import { type Beads, wander } from './curves';
import { addLipids, largeLipid, type Spot, spread, SURFACE } from './membrane';
import { inBacterium } from './places';
import { about, after, between, type V3 } from './turns';

/**
 * A whole bacterium, cut across. Everything here is in one slice 24 nm thick — about one
 * ribosome — seen face on, so the cell fits in the picture at its own size.
 */

/** Middles of the inner membrane, the cell wall and the outer membrane, from the axis, in nm. */
const INNER = 414;
const WALL = 428;
const OUTER = 437;
/** How thick the slice is. */
const DEEP = 24;
/** How far the folded chromosome reaches from the middle. */
const NUCLEOID = 285;
/** One lipid is drawn for this much of the membrane, in nm². */
const PER_LIPID = 4;
/** Part of the cytoplasm that large molecules take up. */
const FULL = 0.25;
/** Ribosomes in a cubic micrometre of a growing cell, taking it all together. */
const RIBOSOMES = 18_000;
/** Of all the ribosomes, this part is among the folded DNA: a tenth to a seventh, as measured. */
const IN_FOLD = 0.13;

export function slice(structures: Structures, seed: number): Built {
  const across = 2 * OUTER + 40;
  const builder = new Builder(structures, [across, across, DEEP], [false, false, true], seed);
  const { random } = builder;

  /** A place on a ring, and the way out of the cell there. */
  const on = (radius: number, angle: number, z: number): Spot => ({
    at: [radius * Math.cos(angle), radius * Math.sin(angle), z],
    normal: [Math.cos(angle), Math.sin(angle), 0],
  });
  /** Turned as the same protein is in a flat membrane, then laid into this ring. */
  const standing = (normal: V3, flipped = false) =>
    after(
      between([0, 1, 0], normal),
      after(
        about([0, 1, 0], 2 * Math.PI * random()),
        flipped ? ([1, 0, 0, 0] as const) : ([0, 0, 0, 1] as const),
      ),
    );

  // ── What sits in the two membranes ────────────────────────────────────────
  // As thick on the ring as they are in “The wall of a bacterium”: one gate for about 900 nm²
  // of outer membrane, and the machines below at a tenth of that.
  const inMembrane = (
    id: string,
    radius: number,
    perArea: number,
    { flipped = false } = {},
  ): void => {
    const area = 2 * Math.PI * radius * DEEP;
    const many = Math.round(area / perArea);
    for (let i = 0; i < many; i++) {
      const spot = on(radius, 2 * Math.PI * ((i + random()) / many), (random() - 0.5) * DEEP);
      builder.add(id, spot.at, standing(spot.normal, flipped), { membrane: true });
    }
  };
  inMembrane('ompf', OUTER, 930);
  inMembrane('synthase', INNER, 3400, { flipped: true });
  inMembrane('maltose', INNER, 2550);

  // ── The membranes themselves ──────────────────────────────────────────────
  builder.addShape('lipid', largeLipid(0.62));
  for (const radius of [OUTER, INNER]) {
    const spots = function* (): Generator<Spot> {
      for (const [along, z] of spread(2 * Math.PI * radius, DEEP, PER_LIPID, random)) {
        yield on(radius, along / radius, z);
      }
    };
    addLipids(builder, spots());
  }

  /**
   * One long thing of its own, held at the middle of its own balls. A body that reached across
   * the whole cell would be looked at by every pointer, and these have thousands of balls each.
   */
  const piece = (molecule: string, id: string, beads: Beads, tremble: number): void => {
    if (beads.length === 0) return;
    const middle = [0, 1, 2].map(
      (k) => beads.reduce((sum, bead) => sum + bead[k]!, 0) / beads.length,
    ) as unknown as V3;
    builder.addShape(
      id,
      beads.map(([x, y, z, r, part]) => [x - middle[0], y - middle[1], z - middle[2], r, part]),
    );
    builder.add(molecule, middle, [0, 0, 0, 1], { shape: id, joined: true, tremble });
  };

  // ── The wall between them: sugar strands about 4 nm apart, tied by peptides ──
  // Kept in arcs, each a body of its own.
  const ARCS = 24;
  const strands = Math.round(DEEP / 4.3);
  const net: Beads[] = Array.from({ length: ARCS }, () => []);
  const zOf = (j: number, angle: number) =>
    ((j + 0.5) / strands - 0.5) * DEEP + 0.7 * Math.sin(5 * WALL * angle * 0.02 + j * 2);
  const radiusOf = (angle: number) => WALL + 0.8 * Math.sin(7 * angle) + 0.5 * Math.cos(11 * angle);
  const step = 0.55 / WALL;
  for (let j = 0; j < strands; j++) {
    // Strands are short; now and then one ends and the next begins.
    let gap = Math.floor(30 * random());
    for (let angle = 0; angle < 2 * Math.PI; angle += step) {
      if (--gap < 0 && gap > -4) continue;
      if (gap <= -4) gap = 25 + Math.floor(50 * random());
      const r = radiusOf(angle);
      const z = zOf(j, angle);
      const arc = net[Math.min(ARCS - 1, Math.floor((ARCS * angle) / (2 * Math.PI)))]!;
      arc.push([r * Math.cos(angle), r * Math.sin(angle), z, 0.42, 0]);
      if (random() < 0.1 && j + 1 < strands) {
        const to = zOf(j + 1, angle);
        for (let k = 1; k < 7; k++) {
          const tie = r - 0.3 * Math.sin((k * Math.PI) / 7);
          arc.push([tie * Math.cos(angle), tie * Math.sin(angle), z + ((to - z) * k) / 7, 0.3, 1]);
        }
      }
    }
  }
  net.forEach((arc, k) => piece('wall', `wall${k}`, arc, 0.15));

  // ── The chromosome, folded in the middle of the cell ──────────────────────
  // About 22 µm of the 1.6 mm of DNA in a cell falls in a slice this thick.
  const inNucleoid = (p: V3) =>
    Math.hypot(p[0], p[1]) < NUCLEOID && Math.abs(p[2]) < DEEP / 2 - 1.5;
  const threads = 28;
  const perThread = 1200;
  for (let i = 0; i < threads; i++) {
    const angle = 2 * Math.PI * random();
    const far = NUCLEOID * Math.sqrt(random());
    const from: V3 = [far * Math.cos(angle), far * Math.sin(angle), (random() - 0.5) * (DEEP - 6)];
    const way: V3 = [random() - 0.5, random() - 0.5, 0.2 * (random() - 0.5)];
    const beads = wander(from, way, perThread, random, {
      step: 0.8,
      radius: 1,
      stiff: 0.72,
      inside: inNucleoid,
    });
    piece('dna', `dna${i}`, beads, 0.1);
    // The proteins that bend and hold it, here and there along the thread.
    for (let k = 60; k < beads.length; k += 70) {
      const [x, y, z] = beads[k]!;
      builder.add(
        'hu',
        [x!, y!, z!],
        about([random(), random(), random()], 2 * Math.PI * random()),
      );
    }
  }

  // ── What swims where ──────────────────────────────────────────────────────
  const cytoplasm: Room = (x, y) => INNER - SURFACE - Math.hypot(x, y);
  const edge = NUCLEOID + 8;
  const inFold: Room = (x, y, z) => Math.min(cytoplasm(x, y, z), edge - Math.hypot(x, y));
  const outOfFold: Room = (x, y, z) => Math.min(cytoplasm(x, y, z), Math.hypot(x, y) - edge);
  const periplasm: Room = (x, y) => {
    const r = Math.hypot(x, y);
    return Math.min(OUTER - SURFACE - r, r - (INNER + SURFACE));
  };
  // Most ribosomes crowd outside the fold, so there are more of them there than the cell's
  // average, and fewer within it. The part of the cytoplasm that the fold takes:
  const fold = (edge / (INNER - SURFACE)) ** 2;
  const ribosomes: readonly Filling[] = [
    {
      room: outOfFold,
      usual: FULL,
      known: [['ribosome70', (RIBOSOMES * (1 - IN_FOLD)) / (1 - fold)]],
      rest: [],
    },
    { room: inFold, usual: FULL, known: [['ribosome70', (RIBOSOMES * IN_FOLD) / fold]], rest: [] },
  ];
  // The ribosomes have taken their part of the room already, so the rest get what is left.
  const taken = (RIBOSOMES * VOLUME(structures.ribosome70!.bump)) / 1e9;
  const others = { ...inBacterium(cytoplasm, false), usual: FULL - taken };
  return builder.finish([
    ...ribosomes,
    others,
    { room: periplasm, usual: 0.04, known: [], rest: [['mbp', 1]], stays: true },
  ]);
}
