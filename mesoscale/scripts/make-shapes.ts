/**
 * Makes src/molecules/shapes.json: the shape of every molecule, from entries of the Protein Data Bank.
 * Run with `pnpm shapes`. It needs the network; the app doesn't.
 */
import { readFileSync, writeFileSync } from 'node:fs';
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
import { type Entry, fetchAtoms, fetchEntry, type P3, type Residue } from './pdb.ts';
import { type Bead, driftRadius, roundOff, withoutBuried } from './round-off.ts';
import { moreShapes } from './shapes-more.ts';

interface Made {
  entry: string;
  /** Kilodaltons of what is in the entry. */
  mass: number;
  /** Radius of a ball that takes up as much room, at 1 mL for each gram. */
  bump: number;
  /** Radius of a ball that drifts through water as fast. */
  drift: number;
  /** From the origin to the farthest place. */
  reach: number;
  /** x, y, z in hundredths of a nanometre, radius in hundredths, part; nucleic acid is part + 128. */
  beads: string;
  count: number;
  /** Places and sizes that the scenes need. */
  marks: Record<string, number | number[]>;
}

const made: Record<string, Made> = {};

const moved = (residues: readonly Residue[], motion: Motion): Residue[] =>
  residues.map((one) => ({ ...one, at: apply(motion, one.at) }));

const only = ({ residues }: Entry, chains: string) =>
  residues.filter(({ chain }) => chains.split(' ').includes(chain));

/** Chains in the order of the entry. */
const byChain = (residues: readonly Residue[]) => {
  const order = [...new Set(residues.map(({ chain }) => chain))];
  return (one: Residue) => order.indexOf(one.chain) % 8;
};

function write(
  id: string,
  entry: string,
  residues: readonly Residue[],
  grain: number,
  {
    partOf = byChain(residues),
    marks = {},
    keep = false,
    whole = false,
  }: {
    partOf?: (one: Residue) => number;
    marks?: Made['marks'];
    /** Where the origin is matters; otherwise it goes to the middle. */
    keep?: boolean;
    /** With the balls inside, for those that a scene cuts open. */
    whole?: boolean;
  } = {},
) {
  const centre = middle(residues);
  const placed = keep
    ? residues
    : moved(residues, { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: times(centre, -1) });
  const all = roundOff(placed, grain, partOf);
  const beads = whole ? all : withoutBuried(all);
  const mass = residues.reduce((sum, one) => sum + one.mass, 0);
  const data = new Int16Array(beads.length * 5);
  beads.forEach(({ at, radius, part, nucleic }: Bead, i) => {
    data.set(
      [...at.map((x) => Math.round(x * 100)), Math.round(radius * 100), part + (nucleic ? 128 : 0)],
      5 * i,
    );
  });
  const round = (x: number) => Math.round(x * 100) / 100;
  made[id] = {
    entry,
    mass: Math.round(mass * 10) / 10,
    bump: round(Math.cbrt((3 * mass * 1.6605) / (4 * Math.PI))),
    drift: round(driftRadius(placed)),
    reach: round(Math.max(...beads.map(({ at, radius }) => Math.hypot(...at) + radius))),
    beads: Buffer.from(data.buffer).toString('base64'),
    count: beads.length,
    marks,
  };
  const { bump, drift, reach, count } = made[id];
  console.log(
    `${id.padEnd(18)} ${entry} ${mass.toFixed(0).padStart(6)} kDa ${String(count).padStart(5)} balls, bump ${bump}, drift ${drift}, reach ${reach} nm`,
    Object.keys(marks).length ? JSON.stringify(marks) : '',
  );
}

/** Puts a membrane in the plane y = 0, with the middle of `up` above it. */
function inMembrane(residues: readonly Residue[], up: (one: Residue) => boolean): Residue[] {
  const { normal, at } = membraneOf(residues);
  const centre = middle(residues);
  const top = residues.filter(up);
  if (!top.length) throw new Error('Nothing says which side of the membrane is up.');
  const above = dot(sub(middle(top), at), normal) > 0;
  const n = above ? normal : times(normal, -1);
  // On the membrane, under the middle.
  const origin = add(centre, times(n, dot(sub(at, centre), n)));
  return moved(residues, frame(origin, n));
}

const names = (entry: Entry, pattern: RegExp) => (one: Residue) =>
  pattern.test(entry.names.get(one.entity) ?? '');

const rotorAxis = (ring: readonly Residue[], stalk: readonly Residue[]) => {
  const origin = middle(ring);
  return [...origin, ...unit(sub(middle(stalk), origin))];
};

const synthase = async (id: string, entry: string, grain: number) => {
  const all = await fetchEntry(entry);
  const placed = inMembrane(all.residues, names(all, /beta/));
  const ring = names(all, /subunit c\b/);
  const stalk = names(all, /gamma|epsilon/);
  write(id, entry, placed, grain, {
    keep: true,
    partOf: (one) => (ring(one) || stalk(one) ? 6 : 0),
    marks: { rotors: rotorAxis(placed.filter(ring), placed.filter(names(all, /gamma/))) },
  });
};

async function synthasePair() {
  // A pair as it sits on the edge of a crista. Up is the way that lies between both.
  const all = await fetchEntry('6B8H');
  const { residues } = all;
  const ring = residues.filter(names(all, /subunit 9/));
  const head = residues.filter(names(all, /alpha|beta/));
  const ringA = ring.filter((one) => /^\d$/.test(one.chain));
  const leftRings = new Set(ringA.map(({ chain }) => chain));
  const ringB = ring.filter((one) => !leftRings.has(one.chain));
  const mids = [middle(ringA), middle(ringB)] as const;
  const leftOf = (at: P3) => Math.hypot(...sub(at, mids[0])) < Math.hypot(...sub(at, mids[1]));
  const heads = [
    middle(head.filter(({ at }) => leftOf(at))),
    middle(head.filter(({ at }) => !leftOf(at))),
  ];
  const ways = [unit(sub(heads[0]!, mids[0])), unit(sub(heads[1]!, mids[1]))] as const;
  const centre = times(add(mids[0], mids[1]), 0.5);
  const motion = frame(centre, add(ways[0], ways[1]), sub(mids[1], mids[0]));
  const stalk = residues.filter(names(all, /gamma|delta|epsilon/));
  const side = new Map<string, boolean>();
  for (const chain of new Set(stalk.map((one) => one.chain))) {
    side.set(chain, leftOf(middle(stalk.filter((one) => one.chain === chain))));
  }
  const gamma = stalk.filter(names(all, /gamma/));
  const onLeft = ({ chain }: Residue) => side.get(chain) === true;
  const onRight = ({ chain }: Residue) => side.get(chain) === false;
  const rightRings = new Set(ringB.map(({ chain }) => chain));
  write('synthasePair', '6B8H', moved(residues, motion), 2, {
    keep: true,
    partOf: (one) =>
      leftRings.has(one.chain) || onLeft(one)
        ? 6
        : rightRings.has(one.chain) || onRight(one)
          ? 7
          : 0,
    marks: {
      angle: Math.round((Math.acos(dot(ways[0], ways[1])) * 180) / Math.PI),
      apart: Math.round(Math.hypot(...sub(mids[0], mids[1])) * 10) / 10,
      rotors: [
        ...rotorAxis(moved(ringA, motion), moved(gamma.filter(onLeft), motion)),
        ...rotorAxis(moved(ringB, motion), moved(gamma.filter(onRight), motion)),
      ],
    },
  });
}

// ── Molecules that swim ─────────────────────────────────────────────────────

const plain = async (id: string, entry: string, grain: number, chains?: string) => {
  const all = await fetchEntry(entry);
  write(id, entry, chains ? only(all, chains) : all.residues, grain);
};

/** Two parts for the large and small half, whose RNA is drawn darker. */
const ribosome = async (id: string, entry: string, small: RegExp) => {
  const all = await fetchEntry(entry);
  const isSmall = names(all, small);
  const lone = names(all, /elongation factor|SERBP|PAI1/i);
  const residues = all.residues.filter((one) => !lone(one));
  write(id, entry, residues, 2.6, { partOf: (one) => (isSmall(one) ? 1 : 0) });
};

const swimmers = [
  () => ribosome('ribosome70', '4YBB', /30S|16S/),
  () => ribosome('ribosome80', '4V6X', /40S|18S|beta-2-like 1/),
  async () => {
    const all = await fetchEntry('1AON');
    const lid = names(all, /GROES/);
    const order = byChain(all.residues);
    write('groel', '1AON', all.residues, 2.2, {
      partOf: (one) => (lid(one) ? 4 : order(one) < 7 && 'ABCDEFG'.includes(one.chain) ? 0 : 1),
    });
  },
  () => plain('polymerase', '4YG2', 1.8),
  () => plain('eftu', '1EFC', 1),
  () => plain('trna', '1EHZ', 0.9),
  () => plain('adk', '4AKE', 0.9, 'A'),
  () => plain('pyk', '1PKY', 1.4),
  () => plain('pfk', '1PFK', 1.4),
  () => plain('citrate', '1CTS', 1.2),
  () => plain('mbp', '1ANF', 1),
  () => plain('hu', '1HUE', 0.8),
  () => plain('cytc', '1HRC', 0.6),
  () => plain('malate', '1MLD', 1.1),
  () => plain('aldolase', '1ALD', 1.3),
  () => plain('hsp90', '2CG9', 1.4, 'A B'),
  () => plain('proteasome', '1RYP', 2),
  () => plain('ran', '1QG4', 0.8),
  () => plain('importin', '1QGK', 1.1),
  () => plain('nucleosome', '1AOI', 1.2),
];

// ── Molecules in membranes ──────────────────────────────────────────────────

const inMembranes = [
  async () => {
    const all = await fetchEntry('2R6G');
    write('maltose', '2R6G', inMembrane(all.residues, names(all, /periplasmic/)), 1.3, {
      keep: true,
    });
  },
  async () => {
    const all = await fetchEntry('5LNK');
    write('complex1', '5LNK', inMembrane(all.residues, names(all, /51 kDa/)), 2, { keep: true });
  },
  async () => {
    const all = await fetchEntry('1BGY');
    write(
      'complex3',
      '1BGY',
      inMembrane(all.residues, ({ chain }) => 'AM'.includes(chain)),
      1.7,
      { keep: true },
    );
  },
  async () => {
    const all = await fetchEntry('1OCC');
    write(
      'complex4',
      '1OCC',
      inMembrane(all.residues, ({ chain }) => 'ER'.includes(chain)),
      1.7,
      { keep: true },
    );
  },
];

// ── Tracks ──────────────────────────────────────────────────────────────────

const chainPlaces = (residues: readonly Residue[], chain: string) =>
  new Map(residues.filter((one) => one.chain === chain).map((one) => [one.number, one.at]));

/** The motion from one copy of a chain to another. */
function between(
  residues: readonly Residue[],
  from: string,
  to: string,
  others = residues,
): Motion {
  const [a, b] = [chainPlaces(residues, from), chainPlaces(others, to)];
  const shared = [...a.keys()].filter((key) => b.has(key));
  return superpose(
    shared.map((key) => a.get(key)!),
    shared.map((key) => b.get(key)!),
  );
}

const tracks = [
  async () => {
    const { residues } = await fetchEntry('3J8I');
    const chains = [...new Set(residues.map(({ chain }) => chain))];
    const steps = chains
      .flatMap((a) => chains.map((b) => (a === b ? null : screwOf(between(residues, a, b)))))
      .filter((one) => one !== null && Math.abs(one.rise) < 3.5 && one.angle > 2.5);
    const { axis, on, angle, rise } = steps[0]!;
    // Up the filament.
    const up = rise > 0 ? axis : times(axis, -1);
    const one = residues.filter(({ chain }) => chain === chains[0]);
    const flat = add(on, times(axis, dot(sub(middle(one), on), axis)));
    const placed = moved(one, frame(flat, up, sub(middle(one), flat)));
    write('actin', '3J8I', placed, 1, {
      keep: true,
      marks: { rise: Math.abs(rise), turn: rise > 0 ? angle : -angle },
    });
  },
  async () => {
    const { residues } = await fetchEntry('3JAL');
    const alphas = 'E J C L A K'.split(' ');
    const betas = 'F G D I B H'.split(' ');
    // From one strand to the next: a thirteenth of a turn.
    const pairs = alphas.flatMap((a) =>
      alphas.filter((b) => b !== a).map((b) => ({ a, b, ...screwOf(between(residues, a, b)) })),
    );
    const lateral = pairs.filter(
      ({ angle, rise }) => Math.abs(angle - (2 * Math.PI) / 13) < 0.05 && Math.abs(rise) < 2,
    );
    const { a, axis, on } = lateral[0]!;
    const alpha = residues.filter(({ chain }) => chain === a);
    // Two betas are near, one on each side. Its own is where the beta of a single pair lands, in the
    // entry with the kinesin head. Towards it is the plus end.
    const head = await fetchEntry('3J8Y');
    const ma = middle(alpha);
    const betaOf = (chain: string) => middle(residues.filter((one) => one.chain === chain));
    const own = middle(moved(only(head, 'B'), between(head.residues, 'A', a, residues)));
    const far = (chain: string) => Math.hypot(...sub(betaOf(chain), own));
    const partner = betas.toSorted((p, q) => far(p) - far(q))[0]!;
    if (far(partner) > 0.5) throw new Error('No beta belongs to this alpha.');
    const mb = betaOf(partner);
    const up = dot(sub(mb, ma), axis) > 0 ? axis : times(axis, -1);
    const dimer = residues.filter(({ chain }) => chain === a || chain === partner);
    const centre = times(add(ma, mb), 0.5);
    const flat = add(on, times(axis, dot(sub(centre, on), axis)));
    const motion = frame(flat, up, sub(centre, flat));
    const placed = moved(dimer, motion);
    const step = screwOf(between(moved(residues, motion), a, lateral[0]!.b));
    const ahead = pairs.find(
      ({ angle, rise, a: from }) => from === a && angle < 0.05 && Math.abs(rise) > 7,
    );
    const long = alphas
      .filter((chain) => chain !== a)
      .map((chain) => sub(middle(residues.filter((one) => one.chain === chain)), ma))
      .find((d) => Math.hypot(...sub(d, times(axis, dot(d, axis)))) < 0.6);
    write('tubulin', '3JAL', placed, 1.2, {
      keep: true,
      partOf: ({ chain }) => (chain === a ? 0 : 1),
      marks: {
        out: Math.hypot(...sub(centre, flat)),
        turn: step.axis[1] > 0 ? step.angle : -step.angle,
        rise: step.axis[1] > 0 ? step.rise : -step.rise,
        repeat: long ? Math.hypot(...long) : Math.abs(ahead?.rise ?? 8.2),
      },
    });
    // A kinesin head where it sits on this dimer, in the same frame.
    const onto = between(head.residues, 'B', partner, placed);
    write('kinesinHead', '3J8Y', moved(only(head, 'K'), onto), 1, { keep: true });
  },
];

// ── Polymerase on DNA ───────────────────────────────────────────────────────

const onDna = async () => {
  const all = await fetchEntry('6ALF');
  const isDna = names(all, /^DNA \(/);
  const isRna = names(all, /^RNA/);
  const dna = all.residues.filter(isDna);
  const strand = (chain: string) =>
    dna.filter((one) => one.chain === chain).sort((a, b) => a.number - b.number);
  const [a, b] = [strand('A'), strand('B')];
  // Both ends of the double helix: the middles of the last pairs.
  const end = (list: Residue[], from: number, to: number) => middle(list.slice(from, to));
  const one = times(add(end(a, 0, 4), end(b, -4, b.length)), 0.5);
  const two = times(add(end(a, -4, a.length), end(b, 0, 4)), 0.5);
  const centre = times(add(one, two), 0.5);
  const placed = moved(
    all.residues,
    frame(centre, sub(middle(all.residues), centre), sub(two, one)),
  );
  const shift = (p: P3) =>
    apply(frame(centre, sub(middle(all.residues), centre), sub(two, one)), p);
  const order = byChain(all.residues.filter((x) => !isDna(x) && !isRna(x)));
  const exit = all.residues.filter(isRna).sort((p, q) => p.number - q.number)[0]!;
  write('copying', '6ALF', placed, 1.8, {
    keep: true,
    partOf: (x) => (isDna(x) ? 6 : isRna(x) ? 7 : order(x)),
    marks: { from: shift(one), to: shift(two), exit: shift(exit.at) },
  });
};

// ── The nuclear pore ────────────────────────────────────────────────────────

const pore = async () => {
  const all = await fetchEntry('7R5K', null);
  const eighth = all.operators.map(({ matrix, vector }) => ({ r: matrix, t: vector }));
  const turn = eighth.find((one) => {
    const trace = one.r[0]! + one.r[4]! + one.r[8]!;
    return Math.abs(trace - (1 + Math.SQRT2)) < 0.02;
  })!;
  const { axis, on } = screwOf(turn);
  const full = eighth.flatMap((motion, k) =>
    moved(all.residues, motion).map((one) => ({ ...one, chain: `${one.chain}/${k}` })),
  );
  const top = middle(all.residues.filter(names(all, /RanBP2/)));
  const bottom = middle(all.residues.filter(names(all, /ELYS/)));
  const up = dot(sub(top, bottom), axis) > 0 ? axis : times(axis, -1);
  const isInMembrane = names(all, /210|NDC1/);
  const height = middle(full.filter(isInMembrane));
  const origin = add(on, times(axis, dot(sub(height, on), axis)));
  // One of its eight equal parts; the others are turned about y by an eighth each.
  const placed = moved(all.residues, frame(origin, up));
  const ring = placed.filter(names(all, /NDC1/)).map(({ at }) => Math.hypot(at[0], at[2]));
  const kind = (one: Residue): number => {
    const name = all.names.get(one.entity) ?? '';
    if (/RanBP2|Nup214|Nup88/i.test(name)) return 2;
    if (/Nup133|Nup107|Nup96|SEC13|SEH1|Nup85|Nup43|Nup160|Nup37|ELYS/i.test(name)) return 0;
    if (/210|NDC1|Aladin/i.test(name)) return 3;
    if (/p54|p58|p62/i.test(name)) return 4;
    return 1;
  };
  write('pore', '7R5K', placed, 5.5, {
    keep: true,
    partOf: kind,
    marks: { membrane: ring.reduce((sum, x) => sum + x, 0) / ring.length },
  });
};

// ── Chloroplasts, mitochondria and synapses ─────────────────────────────────

/** In a membrane, with what `up` picks above it, or below it if `flip`. */
const lying = async (
  id: string,
  entry: string,
  grain: number,
  up: (one: Residue, all: Entry) => boolean,
  {
    flip = false,
    without,
    partOf,
  }: { flip?: boolean; without?: RegExp; partOf?: (one: Residue, all: Entry) => number } = {},
) => {
  const all = await fetchEntry(entry);
  const residues = without ? all.residues.filter((one) => !names(all, without)(one)) : all.residues;
  const placed = inMembrane(residues, (one) => up(one, all));
  write(
    id,
    entry,
    flip ? moved(placed, { r: [1, 0, 0, 0, -1, 0, 0, 0, -1], t: [0, 0, 0] }) : placed,
    grain,
    { keep: true, ...(partOf ? { partOf: (one: Residue) => partOf(one, all) } : {}) },
  );
};
const called = (pattern: RegExp) => (one: Residue, all: Entry) => names(all, pattern)(one);

const organelles: Record<string, () => Promise<void>> = {
  rubisco: () => plain('rubisco', '8RUC', 5),
  plastocyanin: () => plain('plastocyanin', '1AG6', 1.2),
  // Up is out of the thylakoid. The part that splits water is inside.
  photosystem2: () =>
    lying('photosystem2', '5XNL', 3.6, called(/Oxygen-evolving/), {
      flip: true,
      partOf: (one, all) =>
        names(all, /a-b binding|a\/b-binding/)(one)
          ? 1
          : names(all, /Oxygen-evolving/)(one)
            ? 2
            : 0,
    }),
  photosystem1: () =>
    lying('photosystem1', '4XK8', 3, called(/iron-sulfur center/), {
      partOf: (one, all) => (names(all, /a-b binding|a\/b binding/)(one) ? 1 : 0),
    }),
  cytochromeB6f: () => lying('cytochromeB6f', '6RQF', 2.4, called(/Cytochrome f/), { flip: true }),
  synthaseLeaf: () => synthase('synthaseLeaf', '6FKF', 3),
  // Up is out of the vesicle.
  vatpase: () =>
    lying('vatpase', '6WM2', 3.4, called(/catalytic subunit A|subunit B/), { without: /SidK/ }),
  // Up is out of the nerve cell.
  ampa: () => lying('ampa', '3KG2', 2.4, ({ number }) => number < 380),
  calcium: () => lying('calcium', '5GJV', 2.4, called(/alpha-2/)),
  // Up is out of the mitochondrion.
  tom: () => lying('tom', '7CK6', 2, called(/TOM22/)),
  porin: async () => {
    // A barrel, open at both ends. What looks greasy is too short to say where its middle is.
    const { residues } = await fetchEntry('2JK4');
    const placed = inMembrane(residues, ({ number }) => number < 30);
    const flat = middle(placed)[1];
    write(
      'porin',
      '2JK4',
      moved(placed, { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, -flat, 0] }),
      1.6,
      {
        keep: true,
      },
    );
  },
  snare: async () => {
    // The bundle is a long rod. Its length goes along x.
    const { residues } = await fetchEntry('1SFC');
    const [a, b] = residues
      .flatMap((p, i) =>
        i % 5 ? [] : residues.filter((_, j) => j % 5 === 0).map((q) => [p.at, q.at] as const),
      )
      .reduce((best, pair) =>
        Math.hypot(...sub(pair[0], pair[1])) > Math.hypot(...sub(best[0], best[1])) ? pair : best,
      );
    const centre = middle(residues);
    write('snare', '1SFC', moved(residues, frame(centre, [0, 1, 0], sub(b, a))), 0.9, {
      keep: true,
    });
  },
};

/** A spike, with its foot at the origin and its three-fold axis up. */
async function standing(id: string, entry: string, partOf: (one: Residue) => number) {
  const { residues } = await fetchEntry(entry);
  const centre = middle(residues);
  // The long axis, found by taking the spread of the residues along a guess again and again.
  let axis: P3 = [0, 0, 1];
  for (let k = 0; k < 40; k++) {
    const next: P3 = [0, 0, 0];
    for (const one of residues) {
      const away = sub(one.at, centre);
      const much = dot(away, axis);
      for (let i = 0; i < 3; i++) next[i] = next[i]! + much * away[i]!;
    }
    axis = unit(next);
  }
  // The ends of the three chains are at the foot, where the stalk would be.
  const feet = residues.filter(({ number }) => number > 1140);
  if (dot(sub(middle(feet), centre), axis) > 0) axis = times(axis, -1);
  const low = Math.min(...residues.map((one) => dot(sub(one.at, centre), axis)));
  write(id, entry, moved(residues, frame(add(centre, times(axis, low)), axis)), 3, {
    keep: true,
    partOf,
  });
}

const viruses: Record<string, () => Promise<void>> = {
  /**
   * The spike stands on a stalk that no structure holds, so the foot of what is known sits at the
   * origin and its three-fold axis points out of the virus.
   */
  spike: () =>
    // The part that first touches a cell is drawn apart from the rest.
    // The entry counts 19 further than the virus does.
    standing('spike', '6VXX', ({ number }) => (number > 349 && number < 548 ? 1 : 0)),
  // Up is out of the virus. Both have a short end outside and a longer one within.
  mProtein: async () => {
    // The entry also holds the piece of an antibody that was used to see it. It counts from a tag,
    // so the short end that is outside begins at 33.
    const all = await fetchEntry('7VGR');
    const placed = inMembrane(only(all, 'A B'), ({ number }) => number < 45);
    write('mProtein', '7VGR', placed, 1.2, { keep: true });
  },
  eProtein: () => lying('eProtein', '7K3G', 1, ({ number }) => number < 15),
  antibody: async () => {
    const { residues } = await fetchEntry('1IGT');
    // The end of one arm, which is what holds on: the first part of a light and a heavy chain.
    const end = residues.filter(({ chain, number }) => 'AB'.includes(chain) && number < 112);
    write('antibody', '1IGT', residues, 1.6, {
      marks: { arm: [...sub(middle(end), middle(residues))] },
    });
  },
  lysozyme: () => plain('lysozyme', '1REX', 0.8),
  albumin: () => plain('albumin', '1AO6', 1.1),
};

// ── Heart muscle ────────────────────────────────────────────────────────────

/** Chain by chain, the motion from one entry onto another. */
const onto = (from: readonly Residue[], a: string, to: readonly Residue[], b: string) =>
  between(from, a, b, to);

/** The thread goes on every 43 nm. */
const THICK = 43;
/** Up to here a myosin can leave the thread and reach out. */
const HINGE = 940;

const muscle: Record<string, () => Promise<void>> = {
  /** Up is towards the end of a muscle’s unit, away from its middle. */
  thick: async () => {
    const all = await fetchEntry('8G4L');
    // Three-fold about z, with the heads towards -z.
    const centre: P3 = [43.5, 43.5, 38];
    const placed = moved(all.residues, frame(centre, [0, 0, -1]));
    const isMyosin = names(all, /^Myosin-7/);
    const isLight = names(all, /light chain/);
    const within = ({ at }: Residue) => at[1] >= -THICK / 2 && at[1] < THICK / 2;
    write(
      'thickTails',
      '8G4L',
      placed.filter((one) => isMyosin(one) && one.number > HINGE && within(one)),
      2.6,
      { keep: true, marks: { repeat: THICK } },
    );
    write(
      'titin',
      '8G4L',
      placed.filter((one) => names(all, /Titin/)(one) && within(one)),
      2.2,
      {
        keep: true,
      },
    );
    write('bindingC', '8G4L', placed.filter(names(all, /binding protein C/)), 2.2, { keep: true });
    // Three rings of heads, each with three pairs. One pair of each ring is kept.
    const starts = placed.filter((one) => isMyosin(one) && one.number === 400);
    const rings = [...starts].sort((a, b) => b.at[1] - a.at[1]);
    const angle = ({ at }: Residue) => Math.atan2(at[2], at[0]);
    for (let ring = 0; ring < 3; ring++) {
      const six = rings.slice(6 * ring, 6 * ring + 6);
      const first = six[0]!;
      // Its partner is the nearest one.
      const other = six
        .slice(1)
        .sort(
          (a, b) => Math.hypot(...sub(a.at, first.at)) - Math.hypot(...sub(b.at, first.at)),
        )[0]!;
      const pair = [first.chain, other.chain];
      const heads = placed.filter((one) => pair.includes(one.chain) && one.number <= HINGE);
      const levers = heads.filter(({ number }) => number > 770 && number < 845);
      const light = placed.filter(isLight);
      const near = [...new Set(light.map(({ chain }) => chain))]
        .map((chain) => {
          const at = middle(light.filter((one) => one.chain === chain));
          return { chain, far: Math.min(...levers.map((one) => Math.hypot(...sub(one.at, at)))) };
        })
        .sort((a, b) => a.far - b.far)
        .slice(0, 4)
        .map(({ chain }) => chain);
      const hinge = middle(heads.filter(({ number }) => number > HINGE - 8));
      write(
        `restingHeads${ring}`,
        '8G4L',
        [...heads, ...light.filter(({ chain }) => near.includes(chain))],
        2.4,
        {
          keep: true,
          partOf: (one) => (isLight(one) ? 1 : one.number > 845 ? 2 : 0),
          marks: { hinge, angle: angle(first) },
        },
      );
    }
  },
  /** One stretch of a thin thread, as long as the rope along it, and a pair of heads that holds on. */
  thin: async () => {
    const all = await fetchEntry('7UTI');
    const { residues } = all;
    const actins = 'C D E F G H I J K L M N O P Q R'.split(' ');
    const step = screwOf(between(residues, 'G', 'N'));
    const steps = 7;
    // What is held on to moves this way: towards the end of the muscle’s unit.
    const up = step.rise < 0 ? times(step.axis, -1) : step.axis;
    const lowToHigh = dot(up, [0, 0, 1]) > 0 ? up : times(up, -1);
    const height = (chain: string) =>
      dot(middle(residues.filter((one) => one.chain === chain)), lowToHigh);
    const rise = (height('G') - height('N')) / steps;
    // The turn for each step is near 193 degrees; the whole turns are put back.
    const signed = dot(step.axis, lowToHigh) > 0 ? step.angle : -step.angle;
    // `step` goes down from G to N, so upwards it is the other way.
    const full = -signed;
    const turns = [0, 1, 2, 3, 4, 5, 6].flatMap((k) =>
      [1, -1].map((way) => (full + way * 2 * Math.PI * k) / steps),
    );
    const near = screwOf(between(residues, 'I', 'H'));
    const nearTurn = dot(near.axis, lowToHigh) > 0 ? near.angle : -near.angle;
    const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const turn = turns.sort((a, b) => apart(a, nearTurn) - apart(b, nearTurn))[0]!;
    const centre = add(
      step.on,
      times(step.axis, dot(sub(middle(only(all, 'J K')), step.on), step.axis)),
    );
    const motion = frame(centre, lowToHigh);
    const placed = moved(residues, motion);
    const length = 14 * rise;
    const chosen = actins.slice(1, 15);
    const mid = middle(placed.filter((one) => chosen.includes(one.chain)))[1];
    const inside = ({ at }: Residue) => Math.abs(at[1] - mid) <= length / 2;
    write(
      'heartActin',
      '7UTI',
      placed.filter((one) => chosen.includes(one.chain)),
      1.9,
      {
        keep: true,
        partOf: (one) => chosen.indexOf(one.chain) % 2,
        marks: { rise, turn, repeat: length },
      },
    );
    const isRope = names(all, /Tropomyosin/);
    write(
      'tropomyosin',
      '7UTI',
      placed.filter((one) => isRope(one) && inside(one)),
      1.3,
      {
        keep: true,
      },
    );
    write('troponin', '7UTI', placed.filter(names(all, /Troponin/)), 1.5, { keep: true });
    // Two heads of one myosin on two neighbours, from muscle in which every head holds on.
    const held = await fetchEntry('7NEP');
    const head = held.residues.filter((one) => one.chain === 'L' && one.number < 700);
    const nearest = 'ABCDEFGHIJK'
      .split('')
      .map((chain) => ({
        chain,
        many: held.residues
          .filter((one) => one.chain === chain)
          .reduce(
            (sum, one) =>
              sum + (head.some(({ at }) => Math.hypot(...sub(at, one.at)) < 0.9) ? 1 : 0),
            0,
          ),
      }))
      .sort((a, b) => b.many - a.many)[0]!.chain;
    const heads = moved(only(held, 'L M N O R S'), onto(held.residues, nearest, placed, 'J'));
    const ends = heads.filter((one) => 'LM'.includes(one.chain) && one.number > 805);
    write('pullingHeads', '7NEP', heads, 2, {
      keep: true,
      partOf: (one) => ('LM'.includes(one.chain) ? 0 : 1),
      marks: {
        end: middle(ends),
        motor: middle(heads.filter((one) => one.chain === 'L' && one.number < 700)),
      },
    });
  },
  myoglobin: () => plain('myoglobin', '3RGK', 0.8),
  creatineKinase: () => plain('creatineKinase', '1I0E', 1.2, 'A B'),
};

// ── The hair of an airway ───────────────────────────────────────────────────

/** The pattern along a cilium comes back after this. */
const REPEAT = 96;
/**
 * The middle of the hair, seen from one double tube of the entry. Turned by a ninth about this
 * place, the grips of its motors come to lie on the next double tube, within 0.6 nm on average.
 */
const HAIR: P3 = [101.5, -19.5, 0];

const cilia: Record<string, () => Promise<void>> = {
  doublet: async () => {
    const all = await fetchEntry('8J07');
    // By their numbers in the entry; small parts that several machines share go with the nearest.
    const kinds: Record<string, number[]> = {
      outerArm: [95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105],
      innerArm: [67, 68, 70, 71, 72, 73, 74, 86, 87, 88, 91, 92],
      spoke: [41, 44, 45, 46, 47, 48, 49, 50, 51, 53, 56, 59, 60, 61, 62, 63, 64, 65, 66, 106],
      tie: [1, 2, 3, 4, 5, 12, 18, 27, 35, 40, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85],
      tubes: [42, 43],
    };
    const shared = [52, 57, 58, 69, 89, 90, 93, 94];
    const kindOf = new Map(
      Object.entries(kinds).flatMap(([kind, ids]) => ids.map((id) => [String(id), kind])),
    );
    const chains = new Map<string, Residue[]>();
    for (const one of all.residues) {
      const list = chains.get(one.chain);
      if (list) list.push(one);
      else chains.set(one.chain, [one]);
    }
    const parts = [...chains.values()].map((list) => ({ list, at: middle(list) }));
    // One whole pattern: what sticks out at an end is there again at the other.
    const inside = (from: number) =>
      parts.filter(({ at }) => at[2] >= from && at[2] < from + REPEAT);
    const heavy = (from: number) => inside(from).reduce((sum, { list }) => sum + list.length, 0);
    const from = [0, 2, 4, 6, 8, 10].sort((a, b) => heavy(b) - heavy(a))[0]!;
    const groups: Record<string, Residue[]> = {
      outerArm: [],
      innerArm: [],
      spoke: [],
      tie: [],
      tubes: [],
      filling: [],
    };
    const known = inside(from).filter(({ list }) => {
      const kind = kindOf.get(list[0]!.entity);
      return kind && kind !== 'tubes';
    });
    for (const { list, at } of inside(from)) {
      const id = list[0]!.entity;
      let kind = kindOf.get(id) ?? 'filling';
      if (shared.includes(Number(id))) {
        const near = known.reduce((best, one) =>
          Math.hypot(...sub(one.at, at)) < Math.hypot(...sub(best.at, at)) ? one : best,
        );
        kind = kindOf.get(near.list[0]!.entity)!;
      }
      groups[kind]!.push(...list);
    }
    const motion = frame([HAIR[0], HAIR[1], from + REPEAT / 2], [0, 0, 1], [-1, 0, 0]);
    const a = apply(motion, [45.5, 54.6, 0]);
    const b = apply(motion, [58.2, 66.6, 0]);
    const near = ({ at }: Residue, [x, , z]: P3) => Math.hypot(at[0] - x, at[2] - z);
    const grains: Record<string, number> = {
      outerArm: 5,
      innerArm: 5,
      spoke: 5,
      tie: 5,
      tubes: 6.5,
      filling: 7,
    };
    for (const [kind, residues] of Object.entries(groups)) {
      const placed = moved(residues, motion);
      const isNew = names(all, /Tubulin alpha/);
      write(kind === 'tubes' ? 'doublet' : kind, '8J07', placed, grains[kind]!, {
        keep: true,
        partOf: (one) =>
          kind === 'tubes' ? (near(one, a) < near(one, b) ? 0 : 2) + (isNew(one) ? 1 : 0) : 0,
        marks: kind === 'tubes' ? { repeat: REPEAT } : {},
      });
      const far = placed.reduce((most, { at }) => Math.max(most, Math.hypot(at[0], at[2])), 0);
      console.log(`  ${kind}: up to ${far.toFixed(1)} nm from the middle of the hair`);
    }
  },
  /** Two single tubes in the middle, with all that sticks out of them. */
  centralPair: async () => {
    const all = await fetchEntry('9IJJ');
    const RISE = 32;
    const chains = new Map<string, Residue[]>();
    for (const one of all.residues) {
      const list = chains.get(one.chain);
      if (list) list.push(one);
      else chains.set(one.chain, [one]);
    }
    const from = 31;
    const residues = [...chains.values()]
      .filter((list) => {
        const z = middle(list)[2];
        return z >= from && z < from + RISE;
      })
      .flat();
    const placed = moved(residues, frame([47.8, 49.1, from + RISE / 2], [0, 0, 1], [1, 0, 0]));
    const isTube = names(all, /Tubulin/);
    const isAlpha = names(all, /Tubulin alpha/);
    write('centralPair', '9IJJ', placed.filter(isTube), 6.5, {
      keep: true,
      partOf: (one) => (isAlpha(one) ? 1 : 0),
      marks: { repeat: RISE },
    });
    write(
      'pairArms',
      '9IJJ',
      placed.filter((one) => !isTube(one)),
      5,
      { keep: true },
    );
  },
};

// ── A virus of bacteria ─────────────────────────────────────────────────────

const chainsOf = (residues: readonly Residue[]) => {
  const chains = new Map<string, Residue[]>();
  for (const one of residues) {
    const list = chains.get(one.chain);
    if (list) list.push(one);
    else chains.set(one.chain, [one]);
  }
  return [...chains.values()];
};

/** One of the equal parts around the y axis; the others are the same, turned. */
const share = (residues: readonly Residue[], parts: number): Residue[] =>
  chainsOf(residues)
    .filter((list) => {
      const [x, , z] = middle(list);
      const angle = Math.atan2(z, x) / (2 * Math.PI);
      return Math.floor((angle - Math.floor(angle)) * parts) === 0;
    })
    .flat();

const IDENTITY: Motion = { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };

const phage: Record<string, () => Promise<void>> = {
  /** All in one frame: up is towards the head, and y = 0 is the lower end of the stretched sheath. */
  phageTail: async () => {
    const all = await fetchEntry('9MKB');
    const end = 84;
    const lay = frame([32.27, 32.29, end], [0, 0, -1]);
    const placed = moved(all.residues, lay);
    const pick = (pattern: RegExp) => placed.filter(names(all, pattern));
    const ringOf = (list: readonly Residue[], rise: number) => {
      const heights = new Map(chainsOf(list).map((one) => [one[0]!.chain, middle(one)[1]]));
      const low = Math.min(...heights.values());
      return (one: Residue) => Math.round((heights.get(one.chain)! - low) / rise) % 2;
    };
    const sheath = share(pick(/^gp18/), 6);
    write('sheath', '9MKB', sheath, 3.4, { keep: true, partOf: ringOf(sheath, 4) });
    write('tailTube', '9MKB', share(pick(/^gp19|^gp3,/), 6), 2.4, { keep: true, partOf: () => 0 });
    write('phageNeck', '9MKB', share(pick(/^gp14|^gp15|^gp13|^gp20|^gpwac/), 6), 3, {
      keep: true,
      partOf: (one) => (names(all, /^gpwac/)(one) ? 1 : 0),
    });
    // The hub has three equal parts and the rest has six.
    const hub = /^gp5,|^gp27|^gp29/;
    const plate = /baseplate|connector|^gp12/;
    write(
      'landingPlate',
      '9MKB',
      share(
        pick(plate).filter((one) => !names(all, hub)(one)),
        6,
      ),
      4,
      {
        keep: true,
        partOf: (one) => (names(all, /^gp12/)(one) ? 2 : names(all, /^gp10|^gp11/)(one) ? 1 : 0),
      },
    );
    write('phageHub', '9MKB', share(pick(hub), 3), 2.4, { keep: true, partOf: () => 0 });
    write('phageTip', '9MKB', share(pick(/^gp27/), 3), 2.4, { keep: true, partOf: () => 0 });

    // The head, moved so that it meets the piece of head that this entry has around the neck.
    const head = await fetchEntry('7VS5', null);
    const isShell = names(head, /Major capsid/);
    const ours = chainsOf(pick(/^gp23/)).map((list) => ({ list, at: middle(list) }));
    const first = ours[0]!;
    const places = new Map(first.list.map((one) => [one.number, one.at]));
    let best = { off: Infinity, motion: IDENTITY };
    for (const list of chainsOf(head.residues.filter(isShell))) {
      // Eleven of its corners are closed. The open one, for the neck, is at this end.
      if (middle(list)[2] < 25) continue;
      const shared = list.filter(({ number }) => places.has(number));
      const motion = superpose(
        shared.map(({ at }) => at),
        shared.map(({ number }) => places.get(number)!),
      );
      // The right one also puts the axis of the head on the axis of the tail.
      const [low, high] = [apply(motion, [0, 0, -40]), apply(motion, [0, 0, 40])];
      const off = Math.hypot(low[0], low[2]) + Math.hypot(high[0], high[2]);
      if (low[1] > high[1] && off < best.off) best = { off, motion };
    }
    // Then exactly onto the axis: only the turn about it and the height are kept.
    const upright = frame([0, 0, 0], [0, 0, -1]);
    const side = apply(upright, [40, 0, 0]);
    const there = sub(apply(best.motion, [40, 0, 0]), apply(best.motion, [0, 0, 0]));
    const twist = Math.atan2(there[0], there[2]) - Math.atan2(side[0], side[2]);
    const [c, q] = [Math.cos(twist), Math.sin(twist)];
    const spin: Motion = {
      r: [c, 0, q, 0, 1, 0, -q, 0, c],
      t: [0, apply(best.motion, [0, 0, 0])[1], 0],
    };
    const whole = moved(moved(head.residues, upright), spin);
    const kind = (one: Residue) =>
      names(head, /Small outer/)(one) ? 1 : names(head, /vertex/)(one) ? 2 : 0;
    const ends = whole.map(({ at }) => at[1]);
    write('phageHead', '7VS5', whole, 7, {
      keep: true,
      partOf: kind,
      marks: {
        low: ends.reduce((a, b) => Math.min(a, b)),
        high: ends.reduce((a, b) => Math.max(a, b)),
        off: Math.round(best.off * 10) / 10,
      },
    });
  },
  /** The same sheath once it has contracted, with y = 0 at its lower end. */
  sheathShort: async () => {
    const all = await fetchEntry('9X3P');
    const placed = moved(all.residues, frame([41.9, 41.9, 59], [0, 0, -1]));
    const sheath = share(placed.filter(names(all, /sheath/)), 6);
    const heights = new Map(chainsOf(sheath).map((one) => [one[0]!.chain, middle(one)[1]]));
    const low = Math.min(...heights.values());
    const cap = placed.filter(names(all, /terminator/));
    write('sheathShort', '9X3P', sheath, 3.4, {
      keep: true,
      partOf: (one) => Math.round((heights.get(one.chain)! - low) / 1.64) % 2,
      marks: { cap: middle(cap)[1] },
    });
  },
  /** The plate once it has opened into a star, with y = 0 where the sheath ends. */
  star: async () => {
    const all = await fetchEntry('5IV7');
    const inner = middle(all.residues.filter(names(all, /gp25/)));
    const placed = moved(all.residues, frame([31.9, 31.9, inner[2] + 0.5], [0, 0, 1]));
    write('landingStar', '5IV7', share(placed, 6), 4, {
      keep: true,
      partOf: (one) => (names(all, /gp10|gp11/)(one) ? 1 : 0),
    });
  },
};

// ── The discs of a rod in the eye ───────────────────────────────────────────

const rod: Record<string, () => Promise<void>> = {
  /** Rhodopsin in pairs, as it comes out of real discs. Up is out of the disc. */
  rhodopsin: async () => {
    const pair = await fetchEntry('6OFJ');
    // The end of the chain is on the outside of the disc.
    const placed = inMembrane(pair.residues, ({ number }) => number > 308);
    write('rhodopsin', '6OFJ', placed, 1.5, { keep: true });
    // One that has caught light, with transducin on it, in the same frame.
    const lit = await fetchEntry('6OYA');
    const whole = moved(lit.residues, between(lit.residues, 'R', 'A', placed));
    const eye = whole.filter(({ chain }) => chain === 'R');
    const [x, , z] = middle(eye);
    const centred = moved(whole, { ...IDENTITY, t: [-x, 0, -z] });
    write(
      'litRhodopsin',
      '6OYA',
      centred.filter(({ chain }) => chain === 'R'),
      1.5,
      { keep: true },
    );
    write(
      'transducin',
      '6OYA',
      centred.filter(({ chain }) => 'ABG'.includes(chain)),
      1.5,
      { keep: true, partOf: ({ chain }) => (chain === 'A' ? 0 : 1) },
    );
  },
  /** A pair of the rim. Up is out of the disc, and x is the line through both. */
  rimPair: async () => {
    const all = await fetchEntry('7ZW1');
    const pair = only(all, 'A B');
    const isIn = ({ number }: Residue) => number > 125 && number < 255;
    const placed = inMembrane(pair, (one) => !isIn(one));
    const [a, b] = ['A', 'B'].map((id) => middle(placed.filter(({ chain }) => chain === id)));
    const way = sub(b!, a!);
    const angle = Math.atan2(way[2], way[0]);
    const [c, q] = [Math.cos(angle), Math.sin(angle)];
    write(
      'rimPair',
      '7ZW1',
      moved(placed, { r: [c, 0, q, 0, 1, 0, -q, 0, c], t: [0, 0, 0] }),
      1.4,
      {
        keep: true,
        marks: { apart: Math.hypot(way[0], way[2]) },
      },
    );
  },
  /** Stands between two discs: up is its long axis. */
  pde6: async () => {
    const all = await fetchEntry('8UGB');
    const mid = middle(all.residues);
    let far = all.residues[0]!.at;
    for (const { at } of all.residues) {
      if (Math.hypot(...sub(at, mid)) > Math.hypot(...sub(far, mid))) far = at;
    }
    write('pde6', '8UGB', moved(all.residues, frame(mid, sub(far, mid))), 1.8, {
      keep: true,
      partOf: ({ chain }) => (chain === 'A' ? 0 : 1),
    });
  },
  rodChannel: async () => {
    const all = await fetchEntry('7RHH');
    const placed = inMembrane(all.residues, ({ chain, number }) => chain === 'A' && number > 330);
    write('rodChannel', '7RHH', placed, 1.7, { keep: true });
  },
  arrestin: () => plain('arrestin', '1CF1', 1.1, 'A'),
};

// ── A bubble in its cage ────────────────────────────────────────────────────

/** Corners of a football: 60 places, each with three neighbours. One of them, and all of them. */
const PHI = (1 + Math.sqrt(5)) / 2;
const football = (edge: number): P3[] => {
  const corners: P3[] = [];
  for (const [a, b, c] of [
    [0, 1, 3 * PHI],
    [1, 2 + PHI, 2 * PHI],
    [PHI, 2, 2 * PHI + 1],
  ] as const) {
    for (let k = 0; k < 8; k++) {
      const [x, y, z] = [k & 1 ? -a : a, k & 2 ? -b : b, k & 4 ? -c : c];
      for (const p of [
        [x, y, z],
        [y, z, x],
        [z, x, y],
      ] as P3[]) {
        if (!corners.some((o) => Math.hypot(...sub(o, p)) < 0.01)) corners.push(p);
      }
    }
  }
  return corners.map((p) => times(p, edge / 2));
};

/** A cage as corners with neighbours, and the way out at each of them. */
function cageOf(corners: readonly P3[]) {
  const near = corners.map((p) =>
    corners
      .map((q, i) => ({ i, far: Math.hypot(...sub(p, q)) }))
      .sort((x, y) => x.far - y.far)
      .slice(1, 4)
      .map(({ i }) => i),
  );
  const out = corners.map((p, i) => {
    const [a, b, c] = near[i]!.map((k) => corners[k]!) as [P3, P3, P3];
    const n = unit(cross(sub(b, a), sub(c, a)));
    return dot(n, p) > 0 ? n : times(n, -1);
  });
  /** The frame of an edge: x along it, y out of the cage, from its middle. */
  const edge = (a: number, b: number) =>
    frame(
      times(add(corners[a]!, corners[b]!), 0.5),
      sideways(add(out[a]!, out[b]!), sub(corners[b]!, corners[a]!)),
      sub(corners[b]!, corners[a]!),
    );
  /** Which way a path turns at its second corner, seen from outside. */
  const turns = (a: number, b: number, c: number) =>
    dot(cross(sub(corners[b]!, corners[a]!), sub(corners[c]!, corners[b]!)), out[b]!) > 0;
  return { corners, near, edge, turns };
}

const sideways = (a: P3, way: P3): P3 => {
  const w = unit(way);
  return sub(a, times(w, dot(a, w)));
};

const backFrom = ({ r, t }: Motion): Motion => {
  const back = [r[0]!, r[3]!, r[6]!, r[1]!, r[4]!, r[7]!, r[2]!, r[5]!, r[8]!];
  return { r: back, t: times(apply({ r: back, t: [0, 0, 0] }, t), -1) };
};

const cage: Record<string, () => Promise<void>> = {
  /**
   * Clathrin was solved in a barrel of 36. Cells mostly make larger cages. Here each leg of one
   * molecule is moved from the edges it follows in the barrel to those of a football, whose edges
   * are as long; at the knee both moves flow into each other.
   */
  triskelion: async () => {
    const all = await fetchEntry('3IYV');
    const chains = chainsOf(all.residues);
    const heavy = chains.filter((list) => list.length > 1000);
    const light = chains.filter((list) => list.length <= 1000);
    const hubOf = (list: readonly Residue[]) => list.find(({ number }) => number === 1590)!.at;
    const hubs: P3[][] = [];
    for (const list of heavy) {
      const p = hubOf(list);
      const known = hubs.find((one) => Math.hypot(...sub(one[0]!, p)) < 5);
      if (known) known.push(p);
      else hubs.push([p]);
    }
    const centres = hubs.map((list) =>
      times(
        list.reduce((x, y) => add(x, y)),
        1 / list.length,
      ),
    );
    const barrel = cageOf(centres);
    const EDGE = 19.8;
    const ball = cageOf(football(EDGE));
    const nearest = (p: P3, among: readonly number[]) =>
      among.reduce((x, y) =>
        Math.hypot(...sub(centres[x]!, p)) < Math.hypot(...sub(centres[y]!, p)) ? x : y,
      );
    const start = centres.findIndex((p) => Math.hypot(...sub(p, hubOf(heavy[3]!))) < 5);
    const legs = heavy.filter((list) => Math.hypot(...sub(hubOf(list), centres[start]!)) < 5);
    const path = legs.map((list) => {
      const at = (n: number) => list.find(({ number }) => number === n)!.at;
      const knee = nearest(at(1130), barrel.near[start]!);
      const ankle = nearest(
        at(700),
        barrel.near[knee]!.filter((i) => i !== start),
      );
      return { list, knee, ankle, left: barrel.turns(start, knee, ankle) };
    });
    // Round the hub in the same order in both cages.
    const order = (c: typeof barrel, from: number, list: readonly number[]) => {
      const f = frame(c.corners[from]!, add(c.corners[from]!, [0, 0, 1e-6]));
      return [...list].sort((i, j) => {
        const [p, q] = [apply(f, c.corners[i]!), apply(f, c.corners[j]!)];
        return Math.atan2(p[2], p[0]) - Math.atan2(q[2], q[0]);
      });
    };
    const knees = order(
      barrel,
      start,
      path.map(({ knee }) => knee),
    );
    const ends = order(ball, 0, ball.near[0]!);
    const whole: Residue[] = [];
    let id = 0;
    for (const { list, knee, ankle, left } of path) {
      const k = ends[knees.indexOf(knee)]!;
      const a = ball.near[k]!.find((i) => i !== 0 && ball.turns(0, k, i) === left)!;
      const [from1, from2] = [barrel.edge(start, knee), barrel.edge(knee, ankle)];
      const [to1, to2] = [backFrom(ball.edge(0, k)), backFrom(ball.edge(k, a))];
      const place = (at: P3, share: number): P3 =>
        add(
          times(apply(to1, apply(from1, at)), share),
          times(apply(to2, apply(from2, at)), 1 - share),
        );
      const smooth = (x: number) => {
        const t = Math.max(0, Math.min(1, x));
        return t * t * (3 - 2 * t);
      };
      const shareOf = (n: number) => smooth((n - 1060) / 180);
      whole.push(
        ...list.map((one) => ({
          ...one,
          at: place(one.at, shareOf(one.number)),
          chain: `H${id}`,
        })),
      );
      // Its light chain lies along the inner half of the leg.
      const inner = list.filter(({ number }) => number > 1240);
      const own = light
        .map((one) => {
          const mid = middle(one);
          return { one, far: Math.min(...inner.map(({ at }) => Math.hypot(...sub(at, mid)))) };
        })
        .sort((x, y) => x.far - y.far)[0]!;
      whole.push(...own.one.map((one) => ({ ...one, at: place(one.at, 1), chain: `L${id}` })));
      id++;
    }
    const far = whole.map(({ at }) => Math.hypot(...at));
    // How well the 60 fit: how near the legs of one come to where the next ones start.
    write('triskelion', '3IYV', whole, 3.6, {
      keep: true,
      partOf: ({ chain }) => (chain.startsWith('L') ? 1 : 0),
      marks: {
        hub: ball.corners[0]!,
        inner: far.reduce((x, y) => Math.min(x, y)),
        outer: far.reduce((x, y) => Math.max(x, y)),
      },
    });
  },
  /** The adaptor, open and flat on a membrane. y = 0 is where the heads of the lipids begin. */
  ap2: async () => {
    const all = await fetchEntry('2XA7');
    const spot = (chain: string, low: number, high: number) =>
      middle(
        all.residues.filter(
          (one) => one.chain === chain && one.number >= low && one.number <= high,
        ),
      );
    // Four places that hold on to lipids and to the cargo lie in one plane.
    const [a, b, c, d] = [spot('A', 9, 60), spot('B', 5, 40), spot('M', 336, 350), spot('P', 1, 6)];
    const n = unit(cross(sub(c!, a!), sub(d!, b!)));
    const mid = middle(all.residues);
    const up = dot(sub(mid, times(add(add(a!, b!), add(c!, d!)), 0.25)), n) > 0 ? n : times(n, -1);
    const heights = all.residues.map(({ at }) => dot(at, up)).sort((x, y) => x - y);
    const low = heights[Math.round(0.01 * heights.length)]!;
    const origin = add(mid, times(up, low - dot(mid, up)));
    write('ap2', '2XA7', moved(all.residues, frame(origin, up)), 1.9, {
      keep: true,
      partOf: ({ chain }) => 'ABMSP'.indexOf(chain) % 4,
    });
  },
  /** One pair of the spiral that pinches the neck, with the axis of the spiral as y. */
  dynamin: async () => {
    const all = await fetchEntry('6DLU', null);
    const middleOfMap = (566 * 0.107) / 2;
    const height = middle(all.residues)[2];
    const placed = moved(all.residues, frame([middleOfMap, middleOfMap, height], [0, 0, 1]));
    const turn = (23.68 * Math.PI) / 180;
    const rise = 0.635;
    // The entry does not say which way the spiral turns. One way its pairs would overlap.
    const overlap = (sign: number) => {
      let many = 0;
      for (const k of [1, 14, 15, 16]) {
        const [c, q] = [Math.cos(sign * turn * k), Math.sin(sign * turn * k)];
        const cells = new Set(placed.map(({ at }) => at.map((v) => Math.round(v / 0.5)).join(' ')));
        for (const { at } of placed) {
          const p = [c * at[0] + q * at[2], at[1] + rise * k, c * at[2] - q * at[0]];
          if (cells.has(p.map((v) => Math.round(v / 0.5)).join(' '))) many++;
        }
      }
      return many;
    };
    const both = [overlap(1), overlap(-1)];
    console.log('  dynamin, overlaps for each way to turn:', both);
    const radii = placed.map(({ at }) => Math.hypot(at[0], at[2]));
    write('dynamin', '6DLU', placed, 2.2, {
      keep: true,
      partOf: ({ number }) => (number < 300 ? 0 : number > 515 && number < 632 ? 2 : 1),
      marks: {
        turn: both[0]! < both[1]! ? turn : -turn,
        rise,
        inner: radii.reduce((x, y) => Math.min(x, y)),
        outer: radii.reduce((x, y) => Math.max(x, y)),
      },
    });
  },
  /** The receptor for iron with its cargo on. y = 0 is the middle of the membrane. */
  ironReceptor: async () => {
    const all = await fetchEntry('1SUV');
    // The first residue that was seen stands on a stalk of about 4 nm.
    const foot = 1.3 + 2 + 4;
    const placed = moved(all.residues, frame([0, 0, foot], [0, 0, -1]));
    write('ironReceptor', '1SUV', placed, 2, {
      keep: true,
      partOf: ({ chain }) => ('AB'.includes(chain) ? 0 : 1),
    });
    await plain('transferrin', '1SUV', 1.4, 'C E');
  },
};

// ── A red blood cell ────────────────────────────────────────────────────────

const redCell: Record<string, () => Promise<void>> = {
  /** What ties the net to the skin. Up is into the cell. */
  ankyrinComplex: async () => {
    const all = await fetchEntry('8CSL');
    const placed = inMembrane(all.residues, names(all, /Ankyrin/));
    write('ankyrinComplex', '8CSL', placed, 3.4, {
      keep: true,
      partOf: (one) => {
        const name = all.names.get(one.entity) ?? '';
        if (/Ankyrin/.test(name)) return 0;
        if (/Band 3/.test(name)) return 1;
        return /4\.2/.test(name) ? 2 : 3;
      },
    });
  },
  band3: async () => {
    const all = await fetchEntry('7UZ3');
    const isIn = (one: Residue) => 'BD'.includes(one.chain) && one.number > 96;
    write('band3', '7UZ3', inMembrane(all.residues, isIn), 2, {
      keep: true,
      partOf: ({ chain }) => ('BD'.includes(chain) ? 1 : 0),
    });
  },
  glut1: async () => {
    const all = await fetchEntry('4PYP');
    const isIn = ({ number }: Residue) => number > 210 && number < 262;
    write('glut1', '4PYP', inMembrane(all.residues, isIn), 1.4, { keep: true, partOf: () => 0 });
  },
  /** The knot of the net. x is along the short thread of actin, and y is up. */
  knot: async () => {
    const all = await fetchEntry('8IAH');
    const actin = all.residues.filter(names(all, /Actin/));
    const mid = middle(actin);
    const placed = moved(all.residues, frame(mid, [0, 1, 0], [0, 0, 1]));
    const spectrin = chainsOf(placed.filter(names(all, /Spectrin/)));
    write('knot', '8IAH', placed, 3.6, {
      keep: true,
      partOf: (one) => {
        const name = all.names.get(one.entity) ?? '';
        if (/Actin/.test(name)) return 0;
        if (/Spectrin/.test(name)) return 1;
        return /ropomyosin|ropomodulin/.test(name) ? 2 : 3;
      },
      marks: {
        // Where the springs begin: x, y and z of each.
        ends: spectrin
          .filter((list) => list.length < 200 || list.length > 400)
          .flatMap((list) => middle(list).map((v) => Math.round(v * 10) / 10)),
      },
    });
  },
  /** One of the 37 links in each strand of a spring. y is its long axis. */
  springLink: async () => {
    const all = await fetchEntry('1U4Q');
    const chain = only(all, 'A');
    const mid = middle(chain);
    const far = (from: P3) =>
      chain.reduce((x, y) =>
        Math.hypot(...sub(x.at, from)) > Math.hypot(...sub(y.at, from)) ? x : y,
      ).at;
    const one = far(mid);
    const other = far(one);
    const placed = moved(chain, frame(mid, sub(other, one)));
    const long = Math.hypot(...sub(other, one));
    const third = placed.filter(({ at }) => Math.abs(at[1]) < long / 6 + 0.2);
    const [x, , z] = middle(third);
    write('springLink', '1U4Q', moved(third, { ...IDENTITY, t: [-x, 0, -z] }), 1.3, {
      keep: true,
      partOf: () => 0,
      marks: { long: long / 3 },
    });
  },
  haemoglobin: async () => {
    const all = await fetchEntry('2DN2');
    write('haemoglobin', '2DN2', all.residues, 1.7, {
      partOf: ({ chain }) => ('AC'.includes(chain) ? 0 : 1),
    });
  },
  carbonicAnhydrase: () => plain('carbonicAnhydrase', '2CA2', 1.2),
  peroxiredoxin: async () => {
    const all = await fetchEntry('1QMV');
    write('peroxiredoxin', '1QMV', all.residues, 1.9, { partOf: () => 0 });
  },
};

// ── Pyruvate dehydrogenase ──────────────────────────────────────────────────

const pdh: Record<string, () => Promise<void>> = {
  /** Sixty copies in a ball with twelve openings. The arms begin at `arms`: x, y and z of each. */
  pdhCore: async () => {
    const all = await fetchEntry('6CT0');
    const chains = chainsOf(all.residues);
    write('pdhCore', '6CT0', all.residues, 2.2, {
      keep: true,
      partOf: ({ number }) => (number < 440 ? 1 : 0),
      marks: {
        arms: chains.flatMap((list) => list[0]!.at.map((v) => Math.round(v * 10) / 10)),
        middles: chains.flatMap((list) => middle(list).map((v) => Math.round(v * 10) / 10)),
      },
    });
  },
  pdhE1: async () => {
    const all = await fetchEntry('3EXE');
    write('pdhE1', '3EXE', all.residues, 2, {
      partOf: (one) => ('AC'.includes(one.chain) ? 0 : 1),
    });
  },
  pdhE3: async () => {
    const all = await fetchEntry('1ZY8');
    write('pdhE3', '1ZY8', all.residues, 1.8, { partOf: ({ chain }) => (chain === 'K' ? 1 : 0) });
  },
  /** The end of an arm. y points to where it carries its load. */
  lipoyl: async () => {
    const all = await fetchEntry('1FYC');
    const list = all.residues;
    const i = list.findIndex(
      (one, k) => one.name === 'LYS' && list[k - 1]?.name === 'ASP' && list[k + 1]?.name === 'ALA',
    );
    // Its two ends are loose and belong to the arm.
    const body = list.slice(Math.max(0, i - 44), i + 42);
    const mid = middle(body);
    const placed = moved(body, frame(mid, sub(list[i]!.at, mid)));
    write('lipoyl', '1FYC', placed, 0.9, {
      keep: true,
      partOf: () => 0,
      marks: { tip: Math.round(10 * Math.hypot(...sub(list[i]!.at, mid))) / 10 },
    });
  },
};

// ── Fatty acid synthase ─────────────────────────────────────────────────────

/** The chains in these entries begin with 32 amino acids that are not in the real protein. */
const TAG = 32;
/** What each stretch of the chain does, by where it ends. */
const JOBS: readonly (readonly [end: number, part: number])[] = [
  [406, 0], // joins (KS)
  [489, 1],
  [810, 2], // loads (MAT)
  [854, 1],
  [1108, 3], // takes out water (DH)
  [1634, 1],
  [1863, 4], // second reduction (ER)
  [2113, 5], // first reduction (KR)
];
const jobOf = (number: number) => JOBS.find(([end]) => number <= end)?.[1] ?? 1;

const fats: Record<string, () => Promise<void>> = {
  /** Up is from the joining half to the other half. Also makes the shuttle at three stops. */
  synthaseFat: async () => {
    const all = await fetchEntry('8VLE');
    const inJob = (part: number) => (one: Residue) => jobOf(one.number - TAG) === part;
    const joins = all.residues.filter(inJob(0));
    const up = sub(middle(all.residues.filter(inJob(4))), middle(joins));
    const right = sub(
      middle(joins.filter((o) => o.chain === 'B')),
      middle(joins.filter((o) => o.chain === 'A')),
    );
    const motion = frame(middle(all.residues), up, right);
    const body = moved(all.residues, motion);
    const spot = (chain: string, number: number) =>
      body.find((one) => one.chain === chain && one.number === number + TAG)!.at;
    const flat = (list: readonly P3[]) =>
      list.flatMap((p) => p.map((v) => Math.round(v * 10) / 10));
    write('synthaseFat', '8VLE', body, 2.4, {
      keep: true,
      partOf: ({ number }) => jobOf(number - TAG),
      marks: {
        // Tyrosine 2034 does the first reduction.
        firstReduction: flat(['A', 'B'].map((chain) => spot(chain, 2034))),
        // Where the cord to the shuttle begins.
        cords: flat(
          ['A', 'B'].map((chain) => body.filter((one) => one.chain === chain).at(-1)!.at),
        ),
      },
    });
    const keyOf = (one: Residue, tag: number) => `${one.chain}${one.number - tag}`;
    const onBody = (list: readonly Residue[], tag: number): Motion => {
      const at = new Map(body.map((one) => [keyOf(one, TAG), one.at]));
      const both = list.filter((one) => at.has(keyOf(one, tag)));
      return superpose(
        both.map((one) => one.at),
        both.map((one) => at.get(keyOf(one, tag))!),
      );
    };
    const shuttle = (id: string, entry: string, list: readonly Residue[]) => {
      // Serine 2156 carries the growing fat.
      const tip = list.find((one) => one.number - TAG === 2156)!.at;
      write(id, entry, list, 0.85, {
        keep: true,
        partOf: () => 0,
        marks: { tip: flat([tip]), middle: flat([middle(list)]), end: flat([list.at(-1)!.at]) },
      });
    };
    const own = async (entry: string) => {
      const other = await fetchEntry(entry);
      const isShuttle = (one: Residue) => one.chain === 'B' && one.number > 2150;
      const rest = other.residues.filter((one) => !isShuttle(one));
      return moved(other.residues.filter(isShuttle), onBody(rest, TAG));
    };
    const atWater = await own('8VG4');
    shuttle('shuttleWater', '8VG4', atWater);
    shuttle('shuttleSecond', '8VF7', await own('8VF7'));
    const joining = await fetchEntry('9MJ9');
    const place = onBody(
      joining.residues.filter((one) => one.chain !== 'C' && one.number < 400),
      0,
    );
    // Only one helix of the shuttle is in this entry, so the whole one is laid onto it.
    const helix = moved(
      joining.residues.filter((one) => one.chain === 'C'),
      place,
    );
    const same = helix.flatMap((one) => {
      const twin = atWater.find((other) => other.number - TAG === 2154 + one.number);
      return twin ? [[twin, one] as const] : [];
    });
    console.log(same.map(([a, b]) => `${a.name}/${b.name}`).join(' '));
    shuttle(
      'shuttleJoin',
      '9MJ9',
      moved(
        atWater,
        superpose(
          same.map(([a]) => a.at),
          same.map(([, b]) => b.at),
        ),
      ),
    );
  },
  cutter: () => plain('cutter', '1XKT', 1.2, 'A'),
};

// ── A proteasome at work ────────────────────────────────────────────────────

const shredder: Record<string, () => Promise<void>> = {
  /** Up is towards the cap. Also makes the tag that sits on it. */
  shredder: async () => {
    const all = await fetchEntry('6MSE');
    const called = (pattern: RegExp) => all.residues.filter(names(all, pattern));
    const gates = chainsOf(called(/alpha type/));
    const [near, far] = [gates.slice(0, 7), gates.slice(7)];
    const barrel = called(/(alpha|beta) type/);
    const cap = called(/regulatory/);
    const [a, b] = [middle(near.flat()), middle(far.flat())];
    const up = dot(sub(middle(cap), middle(barrel)), sub(a, b)) > 0 ? sub(a, b) : sub(b, a);
    const tag = only(all, 'u');
    const motion = frame(middle(barrel), up, sub(middle(tag), middle(cap)));
    const flat = (list: readonly P3[]) =>
      list.flatMap((p) => p.map((v) => Math.round(v * 10) / 10));
    const body = all.residues.filter(({ chain }) => chain !== 'u' && chain !== 'v');
    const nameOf = (one: Residue) => all.names.get(one.entity) ?? '';
    const chain = moved(only(all, 'v'), motion);
    const blades = chainsOf(called(/beta type-[567]$/)).map((list) => list[0]!.at);
    write('shredder', '6MSE', moved(body, motion), 1.7, {
      keep: true,
      whole: true,
      partOf: (one) => {
        const name = nameOf(one);
        if (/alpha type/.test(name)) return 0;
        if (/beta type/.test(name)) return 1;
        if (/regulatory subunit (4|6A|6B|7|8|10B)$/.test(name)) return 2;
        if (/subunit 14$/.test(name)) return 4;
        return /subunit (4|2)$/.test(name) ? 5 : 3;
      },
      marks: {
        chain: flat(chain.map(({ at }) => at)),
        blades: flat(
          moved(
            blades.map((at) => ({ ...body[0]!, at })),
            motion,
          ).map(({ at }) => at),
        ),
        tag: flat(
          moved(tag, motion)
            .map(({ at }) => at)
            .slice(0, 1),
        ),
        receptor: flat([
          middle(moved(called(/regulatory subunit 4$/), motion).filter((one) => one.chain === 'b')),
        ]),
      },
    });
    write('tagOnCutter', '6MSE', moved(tag, motion), 0.7, { keep: true, partOf: () => 0 });
  },
  ubiquitin: () => plain('ubiquitin', '1UBQ', 0.7),
  /** Every third amino acid of a small barrel, in the order of its chain. */
  victim: async () => {
    const all = await fetchEntry('1EMA');
    const mid = middle(all.residues);
    const every = all.residues.filter((_, i) => i % 3 === 1);
    write('victim', '1EMA', moved(all.residues, { ...IDENTITY, t: times(mid, -1) }), 1.1, {
      keep: true,
      partOf: () => 0,
      marks: {
        chain: every.flatMap(({ at }) => sub(at, mid).map((v) => Math.round(v * 10) / 10)),
      },
    });
  },
};

// ── A clot ──────────────────────────────────────────────────────────────────

const clots: Record<string, () => Promise<void>> = {
  /** Fibrinogen, lying along y. Its holes face x. Also makes thrombin, in the place where it cuts. */
  fibrin: async () => {
    const all = await fetchEntry('3GHG');
    const body = only(all, 'A B C D E F');
    const [left, right] = [middle(only(all, 'C')), middle(only(all, 'F'))];
    const holes = [middle(only(all, 'M')), middle(only(all, 'N'))];
    const centre = times(add(left, right), 0.5);
    const mean = times(add(holes[0]!, holes[1]!), 0.5);
    const motion = frame(centre, sub(right, left), sub(mean, centre));
    const placed = moved(body, motion);
    write('fibrin', '3GHG', placed, 1.15, {
      keep: true,
      partOf: ({ at }) => (Math.abs(at[1]) < 4.5 ? 0 : Math.abs(at[1]) > 14 ? 2 : 1),
      marks: {
        holes: holes.flatMap((at) =>
          moved([{ ...body[0]!, at }], motion)[0]!.at.map((v) => Math.round(v * 10) / 10),
        ),
      },
    });
    // Laid on by the gamma chains, the only ones numbered alike in both.
    const cut = await fetchEntry('2A45');
    const from: P3[] = [];
    const to: P3[] = [];
    for (const [a, b] of ['IC', 'LF']) {
      const there = new Map(only(all, b!).map((one) => [one.number, one.at]));
      for (const one of only(cut, a!)) {
        const at = there.get(one.number);
        if (at) {
          from.push(one.at);
          to.push(at);
        }
      }
    }
    const lay = superpose(from, to);
    const off = from.map((at, i) => Math.hypot(...sub(apply(lay, at), to[i]!)));
    console.log(
      `  laid on by ${from.length}, off by ${Math.sqrt(off.reduce((sum, v) => sum + v * v, 0) / off.length).toFixed(2)} nm`,
    );
    write('thrombin', '2A45', moved(moved(only(cut, 'A B'), lay), motion), 0.9, { keep: true });
  },
  tier: () => plain('tier', '4KTY', 1.1),
};

// ── Medicines, and what they hit ────────────────────────────────────────────

const defence: Record<string, () => Promise<void>> = {
  /**
   * The receptor of a T cell, up out of the cell, and in the same frame what it holds on another
   * cell: a piece of protein in its holder, and the T cell’s second hand on that holder.
   */
  tReceptor: async () => {
    const all = await fetchEntry('6JXR');
    const outer = (one: Residue) => 'mn'.includes(one.chain) && one.number < 230;
    const raw = all.residues;
    const placed = inMembrane(raw, outer);
    // The same motion, for what comes from the other entry.
    const placing = superpose(
      raw.map(({ at }) => at),
      placed.map(({ at }) => at),
    );
    write('tReceptor', '6JXR', placed, 1.6, {
      keep: true,
      partOf: ({ chain }) => ('mn'.includes(chain) ? 0 : 1),
    });
    const { residues } = await fetchEntry('3T0E');
    // The constant part of one chain is the same in both. One entry counts 2 further.
    const same = (list: readonly Residue[], chain: string, off: number) =>
      new Map(
        list.filter((one) => one.chain === chain).map((one) => [one.number - off, one.at] as const),
      );
    const [from, to] = [same(residues, 'D', 2), same(raw, 'n', 0)];
    const keys = [...from.keys()].filter((k) => k > 116 && k < 244 && to.has(k));
    const fit = superpose(
      keys.map((k) => from.get(k)!),
      keys.map((k) => to.get(k)!),
    );
    const off = Math.sqrt(
      keys.reduce((sum, k) => {
        const d = sub(apply(fit, from.get(k)!), to.get(k)!);
        return sum + dot(d, d);
      }, 0) / keys.length,
    );
    console.log('receptor onto receptor', keys.length, 'residues,', off.toFixed(3), 'nm');
    const held = moved(moved(residues, fit), placing);
    const holder = held.filter(({ chain }) => 'AB'.includes(chain));
    const isPiece = ({ chain, number }: Residue) => chain === 'B' && number < 17;
    const partOf = (one: Residue) => (isPiece(one) ? 1 : 0);
    const last = (list: readonly Residue[], chain: string): P3 => [
      ...list.filter((one) => one.chain === chain).at(-1)!.at,
    ];
    write('holderHeld', '3T0E', holder, 1, {
      keep: true,
      partOf,
      marks: { a: last(holder, 'A'), b: last(holder, 'B') },
    });
    const hand = held.filter(({ chain }) => chain === 'E');
    write('secondHand', '3T0E', hand, 1, {
      keep: true,
      partOf: () => 0,
      marks: { foot: last(hand, 'E') },
    });
    // On its own the holder stands upright: its feet below, and the piece on top.
    const feet = times(add(last(holder, 'A'), last(holder, 'B')), 0.5);
    const top = middle(holder.filter(isPiece));
    const upright = moved(holder, frame(feet, unit(sub(top, feet))));
    write('holder', '3T0E', upright, 1, {
      keep: true,
      partOf,
      marks: { a: last(upright, 'A'), b: last(upright, 'B') },
    });
  },
  /** The receptor of a B cell: an antibody that has kept its feet in the skin of the cell. */
  bReceptor: async () => {
    const { residues } = await fetchEntry('7XQ8');
    const isAntibody = ({ chain }: Residue) => 'CvLR'.includes(chain);
    const placed = inMembrane(residues, (one) => isAntibody(one) && one.number < 130);
    write('bReceptor', '7XQ8', placed, 1.8, {
      keep: true,
      partOf: (one) => (isAntibody(one) ? 0 : 1),
      marks: {
        left: middle(placed.filter((one) => 'CL'.includes(one.chain) && one.number < 130)),
        right: middle(placed.filter((one) => 'vR'.includes(one.chain) && one.number < 130)),
      },
    });
  },
  /** The word of a T cell to a B cell: three alike, with what the B cell hears it with. Up is the T cell. */
  goAhead: async () => {
    const { residues } = await fetchEntry('3QD6');
    const word = residues.filter(({ chain }) => 'ABC'.includes(chain));
    const near = [...'RSTU'].filter((chain) => {
      const ear = residues.filter((one) => one.chain === chain);
      return ear.some((a) => word.some((b) => Math.hypot(...sub(a.at, b.at)) < 0.8));
    });
    const ears = residues.filter(({ chain }) => near.includes(chain));
    const ends = middle(ears.filter(({ number }) => number > 118));
    const starts = middle(word.filter(({ number }) => number < 12));
    const placed = moved([...word, ...ears], frame(middle(word), unit(sub(starts, ends))));
    const lastOf = (chain: string): P3 => [
      ...placed.filter((one) => one.chain === chain).at(-1)!.at,
    ];
    write('goAhead', '3QD6', placed, 1, {
      keep: true,
      partOf: ({ chain }) => (near.includes(chain) ? 1 : 0),
      marks: {
        starts: middle(placed.filter((one) => 'ABC'.includes(one.chain) && one.number < 12)),
        ends: near.flatMap(lastOf),
      },
    });
  },
  /** One of the enzymes that cut proteins to pieces in the bubbles of such cells. */
  cathepsin: () => plain('cathepsin', '1GLO', 0.8),
};

const vaccine: Record<string, () => Promise<void>> = {
  /** The spike that the message of a vaccine makes, as it was seen: one of three parts reaches up. */
  vaccineSpike: () =>
    standing('vaccineSpike', '7L7K', ({ number }) => (number > 330 && number < 529 ? 1 : 0)),
  /**
   * What the virus holds on to: a pair, with its feet in the skin of a cell. Up is out of the cell,
   * and the origin is in the middle of the membrane. `grips` is where the virus was caught.
   */
  receptor: async () => {
    const all = await fetchEntry('6M17');
    const pair = only(all, 'B D');
    // The entry counts 9 less than the protein does.
    const feet = middle(pair.filter(({ number }) => number > 732 && number < 755));
    const heads = middle(pair.filter(({ number }) => number < 600));
    const placing = frame(feet, unit(sub(heads, feet)));
    const grips = ['E', 'F'].map((chain) => apply(placing, middle(only(all, chain))));
    write('receptor', '6M17', moved(pair, placing), 2, {
      keep: true,
      partOf: () => 0,
      marks: { left: [...grips[0]!], right: [...grips[1]!] },
    });
  },
};

const medicines: Record<string, () => Promise<void>> = {
  /** The enzyme that ties the cell wall together, with ampicillin caught in it. */
  wallBuilder: async () => {
    const { residues } = await fetchEntry('5HL9', null);
    const drug = await fetchAtoms('5HL9', (atom) => atom.label_comp_id === 'AIX');
    // One helix through the membrane, with the start of the chain inside of the cell.
    const part = (from: number, to: number) =>
      middle(residues.filter(({ number }) => number >= from && number <= to));
    const [low, mid, high] = [part(11, 14), part(11, 27), part(24, 27)];
    const motion = frame(mid, unit(sub(high, low)));
    const [x, y, z] = apply(motion, middle(drug));
    write('wallBuilder', '5HL9', moved(residues, motion), 1.2, {
      keep: true,
      marks: { drug: [x, y, z].map((v) => Math.round(v * 100) / 100) },
    });
  },
  /** The enzyme that cuts penicillins, with one caught in it. */
  lactamase: async () => {
    const { residues } = await fetchEntry('1FQG', null);
    const drug = middle(await fetchAtoms('1FQG', (atom) => atom.label_comp_id === 'PNM'));
    // The drug on top, so that a scene can turn it to where it wants.
    const motion = frame(middle(residues), unit(sub(drug, middle(residues))));
    write('lactamase', '1FQG', moved(residues, motion), 1, {
      keep: true,
      marks: { drug: apply(motion, drug).map((v) => Math.round(v * 100) / 100) },
    });
  },
  /** A pump through both membranes, with its axis along y, and where it was caught with a drug. */
  effluxPump: async () => {
    const pump = await fetchEntry('5O66', null);
    const held = await fetchEntry('4DX5', null);
    const drug = await fetchAtoms(
      '4DX5',
      (atom) => atom.label_comp_id === 'MIY' && atom.auth_asym_id === 'B',
    );
    const gate = only(pump, 'A B C');
    const motor = only(pump, 'J K L');
    const up = unit(sub(middle(gate), middle(motor)));
    // Its three alike pieces give the axis more exactly than the middles do.
    const turnOf = screwOf(between(gate, 'A', 'B'));
    const axis = dot(turnOf.axis, up) > 0 ? turnOf.axis : times(turnOf.axis, -1);
    // The part of the motor that lies in the inner membrane: helices 1 to 12 of each piece.
    const isIn = ({ number }: Residue) =>
      (number > 8 && number < 30) || (number > 337 && number < 500) || number > 870;
    const inner = middle(motor.filter(isIn));
    const origin = add(turnOf.on, times(axis, dot(sub(inner, turnOf.on), axis)));
    // Onto whichever of the three holds itself most like the one with the drug.
    const from = chainPlaces(held.residues, 'B');
    const fits = ['J', 'K', 'L'].map((chain) => {
      const to = chainPlaces(pump.residues, chain);
      const shared = [...from.keys()].filter((key) => to.has(key));
      const lay = superpose(
        shared.map((key) => from.get(key)!),
        shared.map((key) => to.get(key)!),
      );
      const off = shared.map((key) => Math.hypot(...sub(apply(lay, from.get(key)!), to.get(key)!)));
      return { chain, lay, off: Math.sqrt(off.reduce((sum, v) => sum + v * v, 0) / off.length) };
    });
    fits.sort((a, b) => a.off - b.off);
    console.log(' ', fits.map(({ chain, off }) => `${chain} ${off.toFixed(3)} nm`).join(', '));
    const at = apply(fits[0]!.lay, middle(drug));
    // The drug to the right of the axis.
    const motion = frame(origin, axis, sub(at, origin));
    const placed = moved(pump.residues, motion);
    // Its strands through the outer membrane, counted with the 22 that are cut off its start.
    const barrel = placed.filter(
      ({ chain, number }) =>
        'ABC'.includes(chain) && ((number > 58 && number < 89) || (number > 269 && number < 305)),
    );
    const round = (v: number) => Math.round(v * 100) / 100;
    write('effluxPump', '5O66', placed, 0.7, {
      keep: true,
      whole: true,
      partOf: ({ chain }) => ('ABC'.includes(chain) ? 0 : 'DEFGHI'.includes(chain) ? 1 : 2),
      marks: {
        drug: apply(motion, at).map(round),
        outer: round(middle(barrel)[1]),
        ends: [
          round(Math.min(...placed.map((one) => one.at[1]))),
          round(Math.max(...placed.map((one) => one.at[1]))),
        ],
      },
    });
  },
  minocycline: async () =>
    write(
      'minocycline',
      '4DX5',
      (
        await fetchAtoms(
          '4DX5',
          (atom) => atom.label_comp_id === 'MIY' && atom.auth_asym_id === 'B',
        )
      ).slice(0, 33),
      0.05,
      { partOf: () => 0 },
    ),
  /** The entry holds it with its ring open, so this is the true one, and the whole drug borrows it. */
  cutAmpicillin: async () =>
    write(
      'cutAmpicillin',
      '5HL9',
      await fetchAtoms('5HL9', (atom) => atom.label_comp_id === 'AIX'),
      0.05,
      { partOf: () => 0 },
    ),
  ampicillin: async () =>
    write(
      'ampicillin',
      '5HL9',
      await fetchAtoms('5HL9', (atom) => atom.label_comp_id === 'AIX'),
      0.05,
      { partOf: () => 0 },
    ),
  vancomycin: async () =>
    write(
      'vancomycin',
      '1SHO',
      // The first of two: its chain of seven, and the two sugars on it.
      await fetchAtoms('1SHO', (atom) => ['A', 'C'].includes(atom.label_asym_id!)),
      0.06,
      { partOf: () => 0 },
    ),
  colistin: async () =>
    write(
      'colistin',
      '5L3G',
      await fetchAtoms('5L3G', (atom) => atom.label_entity_id === '3'),
      0.06,
      {
        partOf: () => 0,
      },
    ),
};

const PATH = 'src/molecules/shapes.json';
/** `pnpm shapes pore` makes only that one anew. */
const some: Record<string, () => Promise<void>> = {
  pore,
  copying: onDna,
  synthase: () => synthase('synthase', '5T4O', 1.6),
  synthasePair,
  ...organelles,
  ...viruses,
  ...muscle,
  ...cilia,
  ...phage,
  ...rod,
  ...cage,
  ...redCell,
  ...pdh,
  ...fats,
  ...shredder,
  ...clots,
  ...medicines,
  ...vaccine,
  /**
   * Three barrels side by side. Their shared axis is that of the crystal, and points out of the
   * cell. The middle of the membrane is between the two belts of tyrosines and phenylalanines, at
   * 1.4 and 4.3 nm.
   */
  ompf: async () => {
    const { residues } = await fetchEntry('2OMF');
    const [x, y] = middle(residues);
    write('ompf', '2OMF', moved(residues, frame([x, y, 2.85], [0, 0, 1])), 1, { keep: true });
  },
  ...defence,
  ...moreShapes({ write, moved, only, plain, names, inMembrane }),
};
const wanted = process.argv.slice(2);
if (wanted.length) Object.assign(made, JSON.parse(readFileSync(PATH, 'utf8')));
const jobs = wanted.length
  ? wanted.map((id) => {
      const job = some[id];
      if (!job)
        throw new Error(`Only these can be made on their own: ${Object.keys(some).join(', ')}`);
      return job;
    })
  : [...swimmers, ...inMembranes, ...tracks, ...Object.values(some)];
// A few at a time, to be kind to the server.
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  }),
);
const sorted = Object.fromEntries(Object.entries(made).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(PATH, JSON.stringify(sorted));
console.log(
  `${Object.keys(sorted).length} shapes, ${Object.values(sorted).reduce((sum, { count }) => sum + count, 0)} balls`,
);
