import type { Structures } from '../molecules/shapes';
import type { Room } from '../sim/world';
import { Builder, type Built } from './build';
import { type Beads, curveThrough } from './curves';
import { addLipids, largeLipid, type Spot } from './membrane';
import { type Body, clearOf, remembered, skin, some } from './surface';
import { ballsAt } from './rest';
import {
  about,
  after,
  between,
  by,
  cross,
  length,
  minus,
  plus,
  type Q,
  unit,
  type V3,
} from './turns';

const UP: V3 = [0, 1, 0];
/** From the middle of a membrane of large lipids to where swimmers stop. */
const SKIN = 2.6;

// ── A coronavirus, cut open ─────────────────────────────────────────────────

/** Across the middle of the skin: whole virions measure 89.8 nm from side to side. */
export const R = 44.9;
/** From the middle of the skin to the foot of a spike, where its stalk is. */
export const STALK = 6.5;
/** Half the length of a bundle of genome and the proteins that hold it. */
const RNP = 7;

/** A bundle: ten lobes of protein in two rings, with the genome wound around them. */
function rnpBeads(random: () => number): Beads {
  const beads: Beads = [];
  for (const [level, twist] of [
    [-3.1, 0],
    [3.1, Math.PI / 5],
  ] as const) {
    for (let k = 0; k < 5; k++) {
      const angle = (2 * Math.PI * k) / 5 + twist;
      beads.push([4.3 * Math.cos(angle), level, 4.3 * Math.sin(angle), 2.5, 0]);
    }
  }
  const turns = 2.5;
  const steps = 54;
  for (let i = 0; i <= steps; i++) {
    const angle = (2 * Math.PI * turns * i) / steps;
    const wobble = 0.6 * (random() - 0.5);
    beads.push([
      (6.2 + wobble) * Math.cos(angle),
      -5 + (10 * i) / steps,
      (6.2 + wobble) * Math.sin(angle),
      0.8,
      1,
    ]);
  }
  return beads;
}

/** As many spots as fit, in no order: one pass, so the skin packs as tightly as it can. */
function packed(
  spots: readonly Spot[],
  random: () => number,
  fits: (spot: Spot, chosen: readonly Spot[]) => boolean,
): Spot[] {
  const order = [...spots];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor((i + 1) * random());
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const chosen: Spot[] = [];
  for (const spot of order) if (fits(spot, chosen)) chosen.push(spot);
  return chosen;
}

/** The room that a virion takes up, with its spikes. */
const WHOLE = [150, 150, 150] as const;

/** Where a spike stands, the way it leans, and how it is turned. */
export interface Leaning {
  readonly foot: V3;
  readonly way: V3;
  readonly turn: Q;
}

/**
 * A virion around a place, without its lipids: those go in when all proteins are there. Only what
 * `isShown` says is put in, by where it is from the middle of the virion.
 */
export function addVirion(
  builder: Builder,
  centre: V3 = [0, 0, 0],
  isShown: (at: V3) => boolean = () => true,
): { spots: Spot[]; spikes: Leaning[] } {
  const size = WHOLE;
  const { random } = builder;
  const put = (molecule: string, at: V3, turn: Q, options: Parameters<Builder['add']>[3]) => {
    if (isShown(at)) builder.add(molecule, plus(centre, at), turn, options);
  };
  const away = (x: number, y: number, z: number) => Math.hypot(x, y, z);
  /** Positive inside the virion, which sits in the middle. The front half is cut away in view. */
  const inside: Body = remembered((x, y, z) => R - away(x, y, z), size);

  // The skin, and where its lipids go. Their normals look inwards, so they are turned around.
  const spots = skin(inside, size, 1.7, random).map(({ at, normal }): Spot => ({
    at,
    normal: by(normal, -1),
  }));

  // Spikes, leaning on stalks that no structure holds still enough to be seen.
  const standing = some(spots, 36, random, (spot, chosen) => clearOf(spot, chosen, 16));
  const spikes: Leaning[] = [];
  standing.forEach(({ at, normal }, i) => {
    const side = unit(cross(normal, [random() - 0.5, random() - 0.5, random() - 0.5]));
    const lean = 0.62 * random() ** 1.4;
    const way = unit(plus(by(normal, Math.cos(lean)), by(side, Math.sin(lean))));
    const stalk: Beads = [];
    for (let k = 0; k <= 5; k++) {
      const p = plus(at, by(way, (k / 5) * STALK));
      stalk.push([...p, 1.15, 0]);
    }
    builder.addShape(`stalk${i}`, stalk);
    if (isShown(at)) {
      builder.add('stalk', centre, undefined, {
        shape: `stalk${i}`,
        membrane: true,
        tremble: 0.12,
      });
    }
    const turn = after(between(UP, way), about(UP, 6 * random()));
    if (isShown(at)) {
      spikes.push({ foot: plus(centre, at), way, turn });
      builder.add('spike', plus(centre, plus(at, by(way, STALK))), turn, { tremble: 0.1 });
    }
  });
  const feet = standing.map(({ at }) => at);
  const clearOfFeet = (at: V3, apart: number) =>
    feet.every((foot) => length(minus(at, foot)) >= apart);

  // A few envelope proteins, and the membrane protein that fills the rest of the skin.
  const small = some(
    spots,
    20,
    random,
    (spot, chosen) => clearOf(spot, chosen, 14) && clearOfFeet(spot.at, 7),
  );
  for (const { at, normal } of small) {
    put('eProtein', at, after(between(UP, normal), about(UP, 6 * random())), {
      membrane: true,
    });
  }
  const many = packed(
    spots,
    random,
    (spot, chosen) =>
      clearOf(spot, chosen, 4.2) && clearOf(spot, small, 5.5) && clearOfFeet(spot.at, 3.6),
  );
  for (const { at, normal } of many) {
    put('mProtein', at, after(between(UP, normal), about(UP, 6 * random())), {
      membrane: true,
    });
  }

  // The genome, in bundles that lie against the inside of the skin.
  builder.addShape('rnp', rnpBeads(random));
  const bundles: V3[] = [];
  for (let k = 0; k < 40_000 && bundles.length < 38; k++) {
    const out = unit([random() - 0.5, random() - 0.5, random() - 0.5]);
    // The inner halves of the membrane protein reach 5 nm in.
    const deep = R - 5 - RNP - 11 * random() ** 2;
    const at = by(out, deep);
    if (bundles.some((one) => length(minus(at, one)) < 14.2)) continue;
    bundles.push(at);
  }
  for (const at of bundles) {
    // They stack against the skin, so each lies with its length along it.
    const along = unit(cross(unit(at), [random() - 0.5, random() - 0.5, random() - 0.5]));
    put('rnp', at, after(between(UP, along), about(UP, 6 * random())), {
      shape: 'rnp',
      tremble: 0.25,
    });
  }

  // The genome is one strand: it runs on from one bundle to the next.
  const threads: Beads = [];
  bundles.forEach((at, i) => {
    for (const other of bundles.slice(i + 1)) {
      if (length(minus(at, other)) > 25 || threads.length > 1800) continue;
      const way = unit(minus(other, at));
      const sideways = unit(cross(way, [random() - 0.5, random() - 0.5, random() - 0.5]));
      const bend = plus(by(plus(at, other), 0.5), by(sideways, 3 + 3 * random()));
      const line = [plus(at, by(way, RNP - 1)), bend, minus(other, by(way, RNP - 1))];
      for (const p of curveThrough(line, 0.8)) {
        if (away(...p) < R - SKIN - 1 && isShown(p)) threads.push([...plus(centre, p), 0.8, 1]);
      }
    }
  });
  builder.addOwn('genome', 'genome', threads, { solid: false, tremble: 0.35 });
  return {
    spots: spots.flatMap(({ at, normal }) =>
      isShown(at) ? [{ at: plus(centre, at), normal }] : [],
    ),
    spikes,
  };
}

/** An antibody that holds on to the top of a spike with one arm. */
export function holding(
  structures: Structures,
  { foot, way, turn }: Leaning,
  roll: number,
  id = 'spike',
): { at: V3; turn: Q } {
  const arm = structures.antibody!.marks.arm as unknown as V3;
  // One arm points down at the top of the spike, and comes nearer until they touch.
  const pose = after(about(way, roll), between(unit(arm), by(way, -1)));
  const spike = ballsAt(structures[id]!, plus(foot, by(way, STALK)), turn);
  const held = ballsAt(structures.antibody!, [0, 0, 0], pose);
  let far = STALK + 34;
  const touches = () =>
    held.some(([p, r]) => {
      const at = plus(p, plus(foot, by(way, far)));
      return spike.some(([o, s]) => length(minus(at, o)) < r + s);
    });
  while (far > STALK && !touches()) far -= 0.2;
  return { at: plus(foot, by(way, far)), turn: pose };
}

export function virus(structures: Structures, seed: number): Built {
  const size = WHOLE;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const away = (x: number, y: number, z: number) => Math.hypot(x, y, z);
  const { spots, spikes } = addVirion(builder);

  // Antibodies, where someone has met this virus before. A few hold on to a spike in view.
  const taken = spikes.filter(({ foot }) => foot[2] < -12).slice(0, 4);
  for (const spike of taken) {
    const { at, turn } = holding(structures, spike, 6 * random());
    builder.add('antibody', at, turn, { tremble: 0.1 });
  }

  builder.addShape('virusLipid', largeLipid(1.04));
  addLipids(builder, spots, { molecule: 'coat', shape: 'virusLipid' });

  /** Outside the virion. The fluid of an airway holds far less protein than a cell does. */
  const fluid: Room = (x, y, z) => away(x, y, z) - R - SKIN;
  return builder.finish([
    {
      room: fluid,
      usual: 0.002,
      known: [
        ['lysozyme', 40_000],
        ['albumin', 4000],
        ['antibody', 1200],
      ],
      rest: [['albumin', 1]],
    },
  ]);
}
