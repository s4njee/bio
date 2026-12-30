/**
 * Shapes for the four motors. The dyneins, the myosin feet and the lever arms are where they were
 * seen; what moves against something else is a shape of its own.
 */
import {
  add,
  apply,
  cross,
  dot,
  frame,
  membraneOf,
  middle,
  type Motion,
  screwOf,
  sub,
  superpose,
  times,
  unit,
} from './geometry.ts';
import { fetchEntry, type P3, type Residue } from './pdb.ts';
import type { Tools } from './shapes-more.ts';

const long = (a: P3) => Math.hypot(...a);
const rounded = (p: P3): P3 => p.map((x) => Math.round(1000 * x) / 1000) as P3;
const chainOf = (residues: readonly Residue[], id: string) =>
  residues.filter(({ chain }) => chain === id);

/** Lays one chain on another of the same protein, by the numbers of their residues. */
function onto(from: readonly Residue[], to: readonly Residue[], off = 0): Motion {
  const places = new Map(to.map((one) => [one.number, one]));
  const shared = from.filter(({ number, name }) => places.get(number + off)?.name === name);
  if (shared.length < 20) throw new Error('Too little is the same.');
  return superpose(
    shared.map(({ at }) => at),
    shared.map(({ number }) => places.get(number + off)!.at),
  );
}

/** A motion as x, y, z and a turn as the scenes write it. */
function poseOf({ r, t }: Motion): number[] {
  const w = Math.sqrt(Math.max(0, 1 + r[0]! + r[4]! + r[8]!)) / 2;
  if (w > 0.05) {
    const k = 1 / (4 * w);
    return [...t, (r[7]! - r[5]!) * k, (r[2]! - r[6]!) * k, (r[3]! - r[1]!) * k, w];
  }
  // Nearly half a turn: the axis is in what stays the same.
  const xs = [0, 4, 8].map((i) => Math.sqrt(Math.max(0, (1 + r[i]!) / 2)));
  const big = xs.indexOf(Math.max(...xs));
  const axis = [0, 1, 2].map((i) =>
    i === big ? xs[big]! : (r[3 * i + big]! + r[3 * big + i]!) / (4 * xs[big]!),
  );
  return [...t, ...axis, w];
}

/** The heavy chains in 7Z8F: the first two are one dynein, the others the second. */
const DYNEINS = ['e', 'f', 'm', 'n'];
/** Up to here it belongs to the tail, from there on it is a cord, and then comes the head. */
const NECK = [1000, 1328] as const;

/**
 * Where the tube is under the four feet. The entry leaves it out. So a foot that was seen on a
 * tube (6RZB) is laid on each of the four, which says where the tubulin is; then the tube is the
 * one on whose wall all four pieces are.
 */
async function tubeUnder(residues: readonly Residue[]): Promise<{ up: P3; on: P3 }> {
  const FOOT = 3271;
  const seen = await fetchEntry('6RZB');
  const foot = chainOf(seen.residues, 'C').filter(({ number }) => number > 15 && number < 135);
  const sites = DYNEINS.map((id) => {
    const motion = onto(foot, chainOf(residues, id), FOOT);
    const [alpha, beta] = ['A', 'B'].map((c) => apply(motion, middle(chainOf(seen.residues, c))));
    return {
      pair: times(add(alpha!, beta!), 0.5),
      foot: apply(motion, middle(foot)),
      up: unit(sub(beta!, alpha!)),
    };
  });
  /** From the axis of a tube to the middle of a pair, and to the middle of a foot. */
  const [PAIR, FAR] = [11.2, 14.6];
  const wrong = (up: P3, on: P3) =>
    sites.reduce((sum, site) => {
      const off = (p: P3) => long(cross(sub(p, on), up));
      return (
        sum +
        (off(site.foot) - FAR) ** 2 +
        0.5 * (off(site.pair) - PAIR) ** 2 +
        4 * (1 - dot(site.up, up))
      );
    }, 0);
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const some = (far: number): P3 => [far * random(), far * random(), far * random()];
  const mean = unit(sites.map(({ up }) => up).reduce(add));
  const mid = times(sites.map(({ foot: at }) => at).reduce(add), 0.25);
  let best = { up: mean, on: mid, cost: Infinity };
  for (let start = 0; start < 60; start++) {
    let up = unit(add(mean, some(1)));
    let on = add(mid, some(40));
    let cost = wrong(up, on);
    for (let k = 0, step = 1; k < 3000; k++) {
      const next = [unit(add(up, some(0.2 * step))), add(on, some(6 * step))] as const;
      const now = wrong(...next);
      if (now < cost) [up, on, cost] = [...next, now];
      else step = Math.max(0.003, 0.997 * step);
    }
    if (cost < best.cost) best = { up, on, cost };
  }
  console.log(`tube under dynein: off by ${best.cost.toFixed(2)}`);
  return best;
}

export const enginesShapes = ({
  write,
  moved,
  names,
}: Tools): Record<string, () => Promise<void>> => ({
  /**
   * Two dyneins on one dynactin. The tube is along y, with its plus end up, and x is the way from it to
   * the middle of all. The middle of the first pair of tubulin under a foot is at height 0.
   */
  dynein: async () => {
    const all = await fetchEntry('7Z8F');
    const { up, on } = await tubeUnder(all.residues);
    const placed = moved(all.residues, frame(on, up, sub(middle(all.residues), on)));
    const isHeavy = (one: Residue) => DYNEINS.includes(one.chain);
    const [from, to] = NECK;
    const isDynein = names(all, /^Cytoplasmic dynein|^Dynein light/);
    const isAdaptor = names(all, /^BICD/);
    const body = placed.filter((one) => !isHeavy(one) || one.number < from);
    const centre = middle(body);
    const inMiddle = (list: readonly Residue[]) =>
      moved(list, { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: times(centre, -1) });
    write('dyneinTail', '7Z8F', inMiddle(body.filter(isDynein)), 2.4, {
      keep: true,
      partOf: (one) => (isHeavy(one) ? 0 : 1),
      marks: { at: rounded(centre) },
    });
    write('dynactin', '7Z8F', inMiddle(body.filter((one) => !isDynein(one))), 2.4, {
      keep: true,
      partOf: (one) => (isAdaptor(one) ? 1 : 0),
      marks: { at: rounded(centre) },
    });
    // One head for all four, since they differ by less than 0.4 nm.
    const head = (id: string) => chainOf(placed, id).filter(({ number }) => number >= to);
    const first = head(DYNEINS[0]!);
    const hub = middle(first);
    const own = moved(first, { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: times(hub, -1) });
    const isFoot = ({ number }: Residue) => number > 3271 + 15 && number < 3271 + 135;
    const poses = DYNEINS.flatMap((id) => poseOf(onto(own, head(id))));
    // The cord from tail to head, where it was seen: every 25th residue.
    const necks = DYNEINS.flatMap((id) => {
      const chain = chainOf(placed, id).filter(({ number }) => number >= from && number < to);
      return Array.from({ length: 13 }, (_, k) =>
        middle(
          chain.slice(
            Math.floor((k * chain.length) / 13),
            Math.floor(((k + 1) * chain.length) / 13),
          ),
        ),
      ).flat();
    });
    write('dyneinHead', '7Z8F', own, 2.4, {
      keep: true,
      partOf: ({ number }) => (number > 3190 && number < 3480 ? 1 : 0),
      marks: {
        poses: poses.map((x) => Math.round(1e4 * x) / 1e4),
        necks: necks.map((x) => Math.round(100 * x) / 100),
        foot: rounded(middle(own.filter(isFoot))),
      },
    });
  },
  /** A foot of myosin V on its actin, in the frame of the shape `actin`, and the lever arm that it holds. */
  myosinFoot: async () => {
    // The frame is worked out as for `actin`.
    const fibre = await fetchEntry('3J8I');
    const ids = [...new Set(fibre.residues.map(({ chain }) => chain))].filter(
      (id) => chainOf(fibre.residues, id).length > 100,
    );
    const actins = ids.map((id) => chainOf(fibre.residues, id));
    const { axis, on, rise } = screwOf(onto(actins[0]!, actins[1]!));
    const up = rise > 0 ? axis : times(axis, -1);
    const mid = middle(actins[0]!);
    const flat = add(on, times(axis, dot(sub(mid, on), axis)));
    const one = moved(actins[0]!, frame(flat, up, sub(mid, flat)));

    const held = await fetchEntry('7PLU');
    const folded = await fetchEntry('2DFS');
    // The chain of actin that this foot stands on most.
    const foot = chainOf(held.residues, 'A');
    const near = (id: string) => {
      const chain = chainOf(held.residues, id);
      return foot.filter(({ at }) => chain.some((x) => long(sub(x.at, at)) < 0.8)).length;
    };
    const under = ['C', 'F', 'G'].toSorted((a, b) => near(b) - near(a))[0]!;
    const motion = onto(chainOf(held.residues, under), one);
    const placed = moved(held.residues, motion);
    const stands = chainOf(placed, 'A');
    /** The lever arm, with its six light chains, as an arm goes on from the foot. */
    const HINGE = 766;
    const arm = folded.residues.filter(
      ({ chain, number }) =>
        'ABCDEFG'.includes(chain) && (chain !== 'A' || (number >= HINGE && number <= 912)),
    );
    const joined = moved(
      arm,
      onto(
        chainOf(folded.residues, 'A').filter(({ number }) => number >= HINGE && number <= 792),
        stands,
      ),
    );
    const heavy = chainOf(joined, 'A');
    const root = middle(heavy.slice(0, 4));
    const tip = middle(heavy.slice(-4));
    const way = unit(sub(tip, root));
    write(
      'myosinFoot',
      '7PLU',
      stands.filter(({ number }) => number < HINGE),
      1.4,
      {
        keep: true,
        partOf: () => 0,
        marks: { root: rounded(root), way: rounded(way) },
      },
    );
    // It stands on its root, along y, and what is out from the actin is at x.
    const out = unit([root[0], 0, root[2]]);
    write('myosinLever', '2DFS', moved(joined, frame(root, way, out)), 1.4, {
      keep: true,
      partOf: ({ chain }) => (chain === 'A' ? 0 : 1),
      marks: { long: Math.round(100 * long(sub(tip, root))) / 100 },
    });
  },
  /** Human ATP synthase, what stands and what turns. It turns about y, and the head is up. */
  engineStand: async () => {
    const all = await fetchEntry('8H9S');
    const isRing = names(all, /subunit C1/);
    const isShaft = names(all, /subunit (gamma|delta|epsilon)/);
    const isBeta = names(all, /subunit beta/);
    const isAlpha = names(all, /subunit alpha/);
    const list = all.residues.filter((one) => !names(all, /inhibitor/)(one));
    const ring = list.filter(isRing);
    const { axis, on } = screwOf(onto(chainOf(ring, '1'), chainOf(ring, '2')));
    const head = middle(list.filter(isBeta));
    const up = dot(sub(head, middle(ring)), axis) > 0 ? axis : times(axis, -1);
    const skin = membraneOf(list.filter((one) => isRing(one) || /^[NPQRST]$/.test(one.chain)));
    const level = add(on, times(up, dot(sub(skin.at, on), up)));
    // The stalk at the side is to the left.
    const side = middle(list.filter(({ chain }) => chain === 'K'));
    const placed = moved(list, frame(level, up, sub(level, side)));
    const turns = (one: Residue) => isRing(one) || isShaft(one);
    console.log(
      `the membrane leans by ${((Math.acos(Math.abs(dot(skin.normal, up))) * 180) / Math.PI).toFixed(1)}°`,
    );
    write(
      'engineStand',
      '8H9S',
      placed.filter((one) => !turns(one)),
      1.4,
      {
        keep: true,
        partOf: (one) => (isAlpha(one) ? 0 : isBeta(one) ? 1 : 2),
      },
    );
    write('engineRotor', '8H9S', placed.filter(turns), 1.2, {
      keep: true,
      partOf: (one) => (isRing(one) ? (one.chain === '1' ? 4 : 3) : 5),
      whole: true,
    });
  },
});
