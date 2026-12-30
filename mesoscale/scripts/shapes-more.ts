/**
 * Shapes for the later places. Each job gets the tools of make-shapes.ts, which runs them.
 */
import {
  add,
  apply,
  cross,
  dot,
  frame,
  middle,
  type Motion,
  screwOf,
  sub,
  superpose,
  times,
  unit,
} from './geometry.ts';
import { apoptosomeShapes } from './shapes-apoptosome.ts';
import { carboxysomeShapes } from './shapes-carboxysome.ts';
import { crisprShapes } from './shapes-crispr.ts';
import { enginesShapes } from './shapes-engines.ts';
import { ldlShapes } from './shapes-ldl.ts';
import { misfoldedShapes } from './shapes-misfolded.ts';
import { punchShapes } from './shapes-punch.ts';
import { type Entry, fetchEntry, type P3, type Residue } from './pdb.ts';

export interface Tools {
  write(
    id: string,
    entry: string,
    residues: readonly Residue[],
    grain: number,
    options?: {
      partOf?: (one: Residue) => number;
      marks?: Record<string, number | number[]>;
      keep?: boolean;
      whole?: boolean;
    },
  ): void;
  moved(residues: readonly Residue[], motion: Motion): Residue[];
  only(entry: Entry, chains: string): Residue[];
  plain(id: string, entry: string, grain: number, chains?: string): Promise<void>;
  names(entry: Entry, pattern: RegExp): (one: Residue) => boolean;
  inMembrane(residues: readonly Residue[], up: (one: Residue) => boolean): Residue[];
}

/** The motion from one chain to another of the same protein, by the numbers of their residues. */
function onto(from: readonly Residue[], to: readonly Residue[], off = 0): Motion {
  const places = new Map(to.map((one) => [one.number, one.at]));
  const shared = from.filter(({ number }) => places.has(number + off));
  return superpose(
    shared.map(({ at }) => at),
    shared.map(({ number }) => places.get(number + off)!),
  );
}

const turnOnly = ({ r }: Motion, p: P3): P3 => apply({ r, t: [0, 0, 0] }, p);

export const moreShapes = (tools: Tools): Record<string, () => Promise<void>> => {
  const { write, moved, only, plain, names, inMembrane } = tools;
  return {
    ...apoptosomeShapes(tools),
    ...carboxysomeShapes(tools),
    ...crisprShapes(tools),
    ...ldlShapes(tools),
    ...punchShapes(tools),
    ...misfoldedShapes(tools),
    ...enginesShapes(tools),
    /**
     * Seven proteins that let a new actin filament grow out of the side of an old one. The old one
     * runs along y, and up is the way in which it grows. The new one leaves towards +x.
     */
    branch: async () => {
      const all = await fetchEntry('7TPT');
      const { residues } = all;
      const chain = (id: string) => residues.filter((one) => one.chain === id);
      const actins = [...'HIJKLMNOPQRSTU'].filter((id) => chain(id).length > 300);
      // Neighbours in one filament are a screw of about 167 degrees and 2.8 nm apart.
      const steps = actins.flatMap((a) =>
        actins
          .filter((b) => b !== a)
          .map((b) => ({ a, b, ...screwOf(onto(chain(a), chain(b))) }))
          .filter(({ angle, rise }) => angle > 2.7 && Math.abs(rise) > 2.3 && Math.abs(rise) < 3.2),
      );
      const linked = (seed: string) => {
        const group = new Set([seed]);
        for (let grown = true; grown;) {
          grown = false;
          for (const { a, b } of steps) {
            if (group.has(a) === group.has(b)) continue;
            group.add(a).add(b);
            grown = true;
          }
        }
        return group;
      };
      const groups = [...new Set(actins.map((id) => [...linked(id)].sort().join('')))];
      const [mother, daughter] = groups.sort((a, b) => b.length - a.length) as [string, string];
      const axisOf = (group: string) => {
        const step = steps.find(({ a }) => group.includes(a))!;
        return { axis: step.axis, on: step.on };
      };
      const complex = residues.filter(({ chain: id }) => 'ABCDEFG'.includes(id));
      const [m, d] = [axisOf(mother), axisOf(daughter)];
      const onAxis = ({ axis, on }: { axis: P3; on: P3 }, p: P3) =>
        add(on, times(axis, dot(sub(p, on), axis)));
      // The new filament grows away from the complex.
      const first = onAxis(d, middle(chain('A').concat(chain('B'))));
      const far = onAxis(d, middle(residues.filter((one) => daughter.includes(one.chain))));
      const grows = unit(sub(far, first));
      // Actin has a direction. The old filament grows the way its actins say.
      const compare = onto(chain(daughter[0]!), chain(mother[0]!));
      const motherGrows = turnOnly(compare, grows);
      const up = dot(motherGrows, m.axis) > 0 ? m.axis : times(m.axis, -1);
      const origin = onAxis(m, middle(complex));
      const motion = frame(origin, up, sub(first, origin));
      const [p, w] = [apply(motion, first), turnOnly(motion, grows)];
      console.log(
        'branch: filaments',
        mother,
        daughter,
        'angle',
        ((Math.acos(dot(up, grows)) * 180) / Math.PI).toFixed(1),
        'check',
        dot(unit(motherGrows), up).toFixed(3),
      );
      write('branch', '7TPT', moved(complex, motion), 1.3, {
        keep: true,
        partOf: ({ chain: id }) => ('AB'.includes(id) ? 1 : 0),
        marks: { from: [...p], way: [...w] },
      });
      // Which way the single actin of the other shapes grows, in its own frame.
      const single = await fetchEntry('3J8I');
      const one = single.residues.filter(({ chain: id }) => id === single.residues[0]!.chain);
      const back = onto(one, chain(daughter[0]!));
      const screws = [...new Set(single.residues.map(({ chain: id }) => id))]
        .filter((id) => id !== one[0]!.chain)
        .map((id) =>
          screwOf(
            onto(
              one,
              single.residues.filter((x) => x.chain === id),
            ),
          ),
        )
        .filter(({ angle, rise }) => angle > 2.5 && Math.abs(rise) < 3.5);
      const s = screws[0]!;
      const actinUp = s.rise > 0 ? s.axis : times(s.axis, -1);
      console.log('actin grows', dot(turnOnly(back, actinUp), grows) > 0 ? 'up' : 'down');
    },
    /** A lid on the growing end of a filament. */
    capper: () => plain('capper', '1IZN', 1.2, 'A B'),
    /** One actin with the small protein that keeps it from sticking to others too early. */
    looseActin: async () => {
      const all = await fetchEntry('2BTF');
      write('looseActin', '2BTF', all.residues, 1.1, {
        partOf: ({ chain }) => (chain === 'P' ? 1 : 0),
      });
    },
    /** The protein that breaks old filaments, where it sits on one actin of the other shape. */
    cofilin: async () => {
      const [all, single] = await Promise.all([fetchEntry('3J0S'), fetchEntry('3J8I')]);
      const id = single.residues[0]!.chain;
      const one = single.residues.filter(({ chain }) => chain === id);
      const chains = [...new Set(single.residues.map(({ chain }) => chain))];
      const found = chains
        .flatMap((a) =>
          chains
            .filter((b) => a !== b)
            .map((b) =>
              screwOf(
                onto(
                  single.residues.filter(({ chain }) => chain === a),
                  single.residues.filter(({ chain }) => chain === b),
                ),
              ),
            ),
        )
        .filter(({ rise, angle }) => Math.abs(rise) < 3.5 && angle > 2.5)[0]!;
      const up = found.rise > 0 ? found.axis : times(found.axis, -1);
      const flat = add(found.on, times(found.axis, dot(sub(middle(one), found.on), found.axis)));
      // As in the shape `actin`.
      const placed = moved(one, frame(flat, up, sub(middle(one), flat)));
      const actin = only(all, 'F');
      const own = [...'MNOPQRSTUVWX']
        .map((c) => only(all, c))
        .filter((list) => list.length)
        .sort((a, b) => {
          const near = (list: Residue[]) =>
            list.filter((x) => actin.some((y) => Math.hypot(...sub(x.at, y.at)) < 0.9)).length;
          return near(b) - near(a);
        })[0]!;
      write('cofilin', '3J0S', moved(own, onto(actin, placed)), 1, { keep: true, partOf: () => 0 });
    },
    /** What tells the branching to begin, just under the skin. */
    wave: () => plain('wave', '3P8C', 1.8),

    // ── A chromosome that is pulled apart ─────────────────────────────────────

    /** What sits on the DNA where a chromosome is pulled, with its own spool. Up is the way out. */
    centromere: async () => {
      const all = await fetchEntry('7YWX');
      const spool = names(all, /histone|DNA/i);
      const core = middle(all.residues.filter(names(all, /histone/i)));
      const rest = middle(all.residues.filter((one) => !spool(one)));
      write('centromere', '7YWX', moved(all.residues, frame(core, sub(rest, core))), 3.2, {
        keep: true,
        partOf: (one) => (spool(one) ? 0 : 1),
      });
    },
    /** The foot of an arm that holds on to a tube. Up is the way to the tube. */
    armFoot: async () => {
      const all = await fetchEntry('8PPR');
      const arm = all.residues.filter(({ chain }) => 'FG'.includes(chain));
      const foot = all.residues.filter(({ chain }) => 'DMNP'.includes(chain));
      // The arm goes on where its chains begin in this entry.
      const first = Math.min(...arm.map(({ number }) => number));
      const end = middle(arm.filter(({ number }) => number < first + 8));
      const far = foot.toSorted(
        (a, b) => Math.hypot(...sub(b.at, end)) - Math.hypot(...sub(a.at, end)),
      );
      const start = middle(far.slice(0, 12));
      const motion = frame(start, sub(end, start));
      write('armFoot', '8PPR', moved(all.residues, motion), 1.6, {
        keep: true,
        partOf: () => 0,
        marks: { end: [...apply(motion, end)] },
      });
    },
    /** The two hands at the other end, which hold the tube. Up is away from the arm. */
    armHead: async () => {
      const all = await fetchEntry('2VE7');
      const near = middle(only(all, 'A'));
      const mate = ['C', 'D'].toSorted(
        (a, b) =>
          Math.hypot(...sub(middle(only(all, a)), near)) -
          Math.hypot(...sub(middle(only(all, b)), near)),
      )[0]!;
      const pair = only(all, `A ${mate}`);
      const isHand = ({ chain, number }: Residue) => number < (chain === 'A' ? 126 : 142);
      const hands = pair.filter(isHand);
      const feet = pair.filter(({ chain, number }) => number > (chain === 'A' ? 230 : 180));
      const [h, f] = [middle(hands), middle(feet)];
      write('armHead', '2VE7', moved(hands, frame(h, sub(h, f))), 1.1, {
        keep: true,
        partOf: () => 0,
      });
    },
    /** Where the two long arms of a cohesin ring come together, with what shuts it. Up is into the ring. */
    ringLock: async () => {
      const all = await fetchEntry('6WG3');
      const isHead = ({ chain, number }: Residue) =>
        'AB'.includes(chain) && (number < 190 || number > 1030);
      const list = all.residues.filter((one) => isHead(one) || 'CD'.includes(one.chain));
      const heads = list.filter(isHead);
      const part = (chain: string) => middle(heads.filter((one) => one.chain === chain));
      const [a, b] = [part('A'), part('B')];
      // The arms leave the heads where their chains are cut off here.
      const stumps = middle(
        heads.filter(
          ({ number }) => (number > 170 && number < 190) || (number > 1030 && number < 1050),
        ),
      );
      const centre = middle(heads);
      const motion = frame(centre, sub(stumps, centre), sub(b, a));
      write('ringLock', '6WG3', moved(list, motion), 2.4, {
        keep: true,
        partOf: ({ chain }) => (chain === 'A' ? 0 : chain === 'B' ? 1 : 2),
      });
    },
    ringHinge: () => plain('ringHinge', '2WD5', 1.2),
    /** The scissors that cut the rings. */
    separase: () => plain('separase', '7NJ1', 1.8),

    // ── The factory for ribosomes ─────────────────────────────────────────────

    /** Reads the genes for ribosomes. It moves along x, and its RNA comes out upwards. */
    polymerase1: async () => {
      const all = await fetchEntry('7OB9');
      const rna = only(all, 'R').toSorted((a, b) => a.number - b.number);
      const dna = only(all, 'S T');
      const body = all.residues.filter(({ chain }) => !'RST'.includes(chain));
      const centre = middle(body);
      // The end of the RNA that was made last lies at the place of work.
      const work = rna.at(-1)!.at;
      const ahead = middle(
        dna
          .toSorted((a, b) => Math.hypot(...sub(b.at, work)) - Math.hypot(...sub(a.at, work)))
          .slice(0, 10),
      );
      const out = rna[0]!.at;
      write(
        'polymerase1',
        '7OB9',
        moved(body, frame(centre, sub(out, centre), sub(ahead, centre))),
        2.4,
        { keep: true, partOf: () => 0 },
      );
    },
    /** What folds and cuts the small part of a ribosome while its RNA is still being made. */
    processome: async () => {
      const all = await fetchEntry('7MQ8');
      const isRna = names(all, /RNA$|rRNA|snoRNA/);
      write('processome', '7MQ8', all.residues, 6, { partOf: (one) => (isRna(one) ? 1 : 0) });
    },
    preLarge: async () => {
      const all = await fetchEntry('6LSS');
      const isRna = names(all, /rRNA/);
      write('preLarge', '6LSS', all.residues, 4.5, { partOf: (one) => (isRna(one) ? 1 : 0) });
    },
    preSmall: async () => {
      const all = await fetchEntry('6G18');
      const isRna = names(all, /rRNA/);
      write('preSmall', '6G18', all.residues, 3.6, { partOf: (one) => (isRna(one) ? 1 : 0) });
    },
    /** Marks single letters of the RNA. */
    marker: () => plain('marker', '5GIN', 1.8, 'A B C D E F G H I J'),

    // ── The motor of a bacterium’s tail, and its nose ─────────────────────────
    // In all of these the axis is y, up is out of the cell, and the middle of the inner membrane
    // is at 0.

    shaft: async () => {
      const all = await fetchEntry('7CGO');
      const isHook = ({ chain }: Residue) => /^D[A-Z]$/.test(chain);
      const still = ({ chain }: Residue) => /^[AB][A-Z]$/.test(chain);
      const axis = middle(all.residues.filter(({ chain }) => /^B[A-Z]$/.test(chain)));
      const motion = frame([axis[0], axis[1], 53.5], [0, 0, -1]);
      const turns = all.residues.filter((one) => !isHook(one) && !still(one));
      // A few loose pieces of the hook have other names. They are above the bearing.
      const lower = moved(turns, motion).filter(({ at }) => at[1] < 34);
      write('shaft', '7CGO', lower, 3, {
        keep: true,
        partOf: ({ chain }) => (/^[A-X]$|^[a-v]$/.test(chain) ? 0 : 1),
      });
      write('bearing', '7CGO', moved(all.residues.filter(still), motion), 3, {
        keep: true,
        partOf: ({ chain }) => (chain.startsWith('A') ? 0 : 1),
      });
      const [a, b] = ['DA', 'DB'].map((id) => all.residues.filter(({ chain }) => chain === id));
      const { angle, rise, axis: way } = screwOf(onto(moved(a!, motion), moved(b!, motion)));
      const sign = way[1] > 0 ? 1 : -1;
      write('hookPiece', '7CGO', moved(a!, motion), 2, {
        keep: true,
        partOf: () => 0,
        marks: { turn: sign * angle, rise: sign * rise },
      });
    },
    tailPiece: async () => {
      const all = await fetchEntry('1UCU');
      const motion = frame([0, 0, 0], [0, 0, 1]);
      write('tailPiece', '1UCU', moved(all.residues, motion), 3, { keep: true, partOf: () => 0 });
    },
    rotorRing: async () => {
      const all = await fetchEntry('8UOX');
      const list = all.residues;
      const centre = middle(list);
      // The top of the ring is just below the membrane.
      write(
        'rotorRing',
        '8UOX',
        moved(list, frame([centre[0], centre[1], 35.8 - 4.6], [0, 0, -1])),
        3.6,
        {
          keep: true,
          partOf: ({ chain }) => ('AB'.includes(chain[0]!) ? 0 : chain[0] === 'C' ? 1 : 2),
        },
      );
    },
    pusher: async () => {
      const all = await fetchEntry('8UCS');
      const wheel = only(all, 'C D E F G');
      const centre = middle(wheel);
      const motion = frame([centre[0], centre[1], 18.6], [0, 0, 1]);
      write('pusher', '8UCS', moved(wheel, motion), 1.5, { keep: true, partOf: () => 0 });
      write('pusherPin', '8UCS', moved(only(all, 'A B'), motion), 1, {
        keep: true,
        partOf: () => 0,
      });
    },
    /** The lower end of six receptors with what they steer. The rest of them goes on upwards. */
    noseTip: async () => {
      const all = await fetchEntry('6S1K');
      const receptors = only(all, 'E F G H I J K L M N O P');
      const centre = middle(receptors);
      const top = Math.min(...receptors.map(({ at }) => at[2]));
      const motion = frame([centre[0], centre[1], top], [0, 0, -1], [1, 0, 0]);
      const ends = ['EF', 'GH', 'IJ', 'KL', 'MN', 'OP'].flatMap((pair) => [
        ...apply(
          motion,
          middle(
            receptors
              .filter(({ chain }) => pair.includes(chain))
              .toSorted((a, b) => a.at[2] - b.at[2])
              .slice(0, 16),
          ),
        ),
      ]);
      write('noseTip', '6S1K', moved(all.residues, motion), 1.7, {
        keep: true,
        partOf: ({ chain }) => ('AB'.includes(chain) ? 1 : 'CD'.includes(chain) ? 2 : 0),
        marks: { ends },
      });
    },
    /** The end of a receptor that is outside and catches the food. */
    noseTop: async () => {
      const all = await fetchEntry('2D4U');
      const chains = [...new Set(all.residues.map(({ chain }) => chain))].slice(0, 2);
      const pair = all.residues.filter(({ chain }) => chains.includes(chain));
      const numbers = pair.map(({ number }) => number);
      const [low, high] = [Math.min(...numbers), Math.max(...numbers)];
      const feet = middle(pair.filter(({ number }) => number < low + 6 || number > high - 6));
      write('noseTop', '2D4U', moved(pair, frame(feet, sub(middle(pair), feet))), 1.5, {
        keep: true,
        partOf: () => 0,
      });
    },
    /** Carries the word from the nose to the motor. */
    messengerY: () => plain('messengerY', '3CHY', 0.8),

    // ── Copying DNA ───────────────────────────────────────────────────────────

    /**
     * The machine that goes ahead. Right is the way it goes, and up is where the first of the two
     * new threads leaves it.
     */
    replisome: async () => {
      const all = await fetchEntry('7PFO');
      const list = all.residues.filter(({ chain }) => !'MN'.includes(chain));
      const old = only(all, 'M').toSorted((a, b) => a.number - b.number);
      const [front, back] = [old[0]!.at, old.at(-1)!.at];
      const ring = middle(only(all, '2 3 4 5 6 7'));
      const right = unit(sub(front, back));
      const maker = middle(only(all, 'A B'));
      const free = sub(maker, ring);
      const up = sub(free, times(right, dot(free, right)));
      const motion = frame(ring, up, right);
      write('replisome', '7PFO', moved(list, motion), 2.6, {
        keep: true,
        partOf: ({ chain }) =>
          '234567'.includes(chain) ? 0 : 'CDEFG'.includes(chain) ? 1 : 'AB'.includes(chain) ? 2 : 3,
        marks: {
          front: [...apply(motion, front)],
          back: [...apply(motion, back)],
          maker: [...apply(motion, maker)],
        },
      });
    },
    /** The maker of the pieces. Up is the way it goes, and the DNA is on the axis. */
    pieceMaker: async () => {
      const all = await fetchEntry('6TNY');
      const ring = middle(only(all, 'E F G'));
      const dna = middle(only(all, 'P T').filter(({ at }) => Math.abs(at[0] - ring[0]) < 1.5));
      const motion = frame([17.4, dna[1], dna[2]], [-1, 0, 0]);
      write('pieceMaker', '6TNY', moved(only(all, 'A B C D'), motion), 1.6, {
        keep: true,
        partOf: () => 0,
      });
      write('clampRing', '6TNY', moved(only(all, 'E F G'), motion), 1, {
        keep: true,
        partOf: () => 0,
      });
    },
    starter: () => plain('starter', '5EXR', 2, 'A B C D'),
    /** Covers single threads. */
    coverSingle: () => plain('coverSingle', '4GOP', 1.3, 'A B C'),
    /** Brings new spools. */
    spoolBringer: () => plain('spoolBringer', '7Y5U', 1.6),
    /** A spool without its DNA. The DNA winds about y, and its middle lies towards +x. */
    spool: async () => {
      const all = await fetchEntry('1AOI');
      const dna = all.residues.filter(({ chain }) => 'IJ'.includes(chain));
      const body = all.residues.filter(({ chain }) => !'IJ'.includes(chain));
      const centre = middle(dna);
      const numbers = only(all, 'I').map(({ number }) => number);
      const half = (Math.min(...numbers) + Math.max(...numbers)) / 2;
      const strand = only(all, 'I').toSorted((a, b) => a.number - b.number);
      // Going round, the way out of the plane adds up to the axis.
      let axis: P3 = [0, 0, 0];
      strand.forEach(({ at }, i) => {
        const next = strand[i + 6];
        if (next) axis = add(axis, cross(sub(at, centre), sub(next.at, centre)));
      });
      const near = middle(dna.filter(({ number }) => Math.abs(number - half) < 5));
      write('spool', '1AOI', moved(body, frame(centre, unit(axis), sub(near, centre))), 1, {
        keep: true,
        partOf: () => 0,
      });
    },

    // ── A killer cell’s kiss ──────────────────────────────────────────────────

    /**
     * One of the 22 parts of a hole, in the frame of the whole hole: up is out of the cell, and the
     * middle of the membrane is at 0. The entry holds one part. The axis is where 22 copies touch
     * each other without a clash, which is also the middle of the picture it was built into.
     */
    holePart: async () => {
      const all = await fetchEntry('7PAG');
      const list = only(all, 'A');
      write('holePart', '7PAG', moved(list, frame([21.7, 21.7, 10.4], [0, 0, 1])), 1.6, {
        keep: true,
        partOf: () => 0,
      });
    },
    looseHole: () => plain('looseHole', '3NSJ', 1.6),
    granzyme: () => plain('granzyme', '1IAU', 1.1, 'A'),
    caspase: () => plain('caspase', '1I3O', 1.2, 'A B C D'),
    /**
     * A holder as nearly every cell has it, held by the receptor of a killer cell, in the frame of
     * `tReceptor`.
     */
    holderOne: async () => {
      const raw = (await fetchEntry('6JXR')).residues;
      const placed = inMembrane(raw, (one) => 'mn'.includes(one.chain) && one.number < 230);
      const { residues } = await fetchEntry('1AO7');
      const target = placed.filter(({ chain }) => chain === 'n');
      const beta = residues.filter(({ chain }) => chain === 'E');
      // The constant part is the same in both, but the entries count differently.
      let best = { off: Infinity, motion: null as Motion | null, by: 0 };
      for (let by = -12; by <= 12; by++) {
        const to = new Map(target.map((one) => [one.number + by, one.at]));
        const own = beta.filter(({ number }) => number > 120 && number < 238 && to.has(number));
        if (own.length < 60) continue;
        const motion = superpose(
          own.map(({ at }) => at),
          own.map(({ number }) => to.get(number)!),
        );
        const off = Math.sqrt(
          own.reduce((sum, { at, number }) => {
            const d = sub(apply(motion, at), to.get(number)!);
            return sum + dot(d, d);
          }, 0) / own.length,
        );
        if (off < best.off) best = { off, motion, by };
      }
      console.log('killer receptor: off by', best.off.toFixed(3), 'nm, counted', best.by);
      const holder = moved(
        residues.filter(({ chain }) => 'ABC'.includes(chain)),
        best.motion!,
      );
      const foot = holder.filter(({ chain }) => chain === 'A').at(-1)!.at;
      write('holderOne', '1AO7', holder, 1, {
        keep: true,
        partOf: ({ chain }) => (chain === 'C' ? 1 : 0),
        marks: { foot: [...foot] },
      });
    },
    /** What the killer holds on with. Up is away from its own skin. */
    gripHead: async () => {
      const all = await fetchEntry('5E6S');
      const list = only(all, 'A B');
      const feet = middle(
        ['A', 'B'].flatMap((id) => list.filter(({ chain }) => chain === id).slice(-12)),
      );
      const finger = middle(
        list.filter(({ chain, number }) => chain === 'A' && number > 128 && number < 307),
      );
      const motion = frame(feet, sub(finger, feet));
      write('gripHead', '5E6S', moved(list, motion), 1.6, {
        keep: true,
        partOf: () => 0,
        marks: { finger: [...apply(motion, finger)] },
      });
    },
    /** What it holds on to: five beads on a string. Up is away from the skin that it stands in. */
    grip: async () => {
      const [low, high] = await Promise.all([fetchEntry('1P53'), fetchEntry('1IC1')]);
      const upright = (list: readonly Residue[]) => {
        const [foot, top] = [middle(list.slice(-10)), middle(list.slice(0, 10))];
        return moved(list, frame(foot, sub(top, foot)));
      };
      const lower = upright(only(low, 'A'));
      const above = Math.max(...lower.map(({ at }) => at[1]));
      const upper = upright(high.residues.filter(({ chain }) => chain === 'A')).map((one) => ({
        ...one,
        at: add(one.at, [0, above, 0]),
      }));
      const list = [...lower, ...upper];
      write('grip', '1P53', list, 1.2, {
        keep: true,
        partOf: () => 0,
        marks: { top: Math.max(...list.map(({ at }) => at[1])) },
      });
    },
    // ── The centriole ─────────────────────────────────────────────────────────

    /**
     * One blade of a centriole, a slice as long as one tubulin pair: a whole tube, a second one on its
     * side, and a third. Up is away from the end that the seeds and the daughter are at, and x points
     * from the middle of the barrel to the first tube.
     *
     * No entry holds a triplet. The first two tubes are those of a hair of the airway. The third is laid
     * on the second as the second lies on the first: where three strands of the first touch the second
     * there, three strands of the second touch the third here.
     */
    blade: async () => {
      const all = await fetchEntry('8J07');
      const isTube = names(all, /Tubulin/);
      const isAlpha = names(all, /Tubulin alpha/);
      const chains = new Map<string, Residue[]>();
      for (const one of all.residues.filter(isTube)) {
        const list = chains.get(one.chain);
        if (list) list.push(one);
        else chains.set(one.chain, [one]);
      }
      const units = [...chains.values()].map((list) => ({
        list,
        at: middle(list),
        alpha: isAlpha(list[0]!),
      }));
      /** Where the strands are, across the tubes, in the order in which they lie side by side. */
      const FIRST: [number, number][] = [
        [43.4, 66.7],
        [48.7, 65.8],
        [53, 62.8],
        [56.1, 58.7],
        [57.2, 53.3],
        [55.3, 48.3],
        [51.2, 44.8],
        [45.9, 43.8],
        [40.8, 45.6],
        [37.1, 49.3],
        [35.1, 54.2],
        [35.5, 59.7],
        [38.4, 64.1],
      ];
      const SECOND: [number, number][] = [
        [46, 71.1],
        [49.4, 75.2],
        [54, 77.7],
        [59.2, 78.2],
        [64.2, 76.7],
        [68.2, 73.3],
        [70.6, 68.7],
        [70.8, 63.3],
        [69, 58.4],
        [65.3, 54.5],
      ];
      const LOW = 42;
      const strand = ([x, y]: [number, number], alpha: boolean) =>
        units
          .filter((one) => one.alpha === alpha && Math.hypot(one.at[0] - x, one.at[1] - y) < 2.2)
          .sort((a, b) => a.at[2] - b.at[2]);
      /** The first whole pair above LOW. Its GTP says that the beta of the same pair is above. */
      const pairOf = (place: [number, number]) => {
        const a = strand(place, true).find(({ at }) => at[2] > LOW)!;
        const b = strand(place, false).find(({ at }) => at[2] > a.at[2])!;
        return [a, b];
      };
      const repeats = [...FIRST, ...SECOND].flatMap((place) => {
        const z = strand(place, true).map(({ at }) => at[2]);
        return z.slice(1).map((one, i) => one - z[i]!);
      });
      const repeat = repeats.reduce((sum, one) => sum + one, 0) / repeats.length;

      // The strands of the first that hold the second, and of the second that hold the third.
      const from = [1, 2, 3].map((k) => pairOf(FIRST[k]!)[0]!);
      let best: { rms: number; motion: Motion } | null = null;
      for (let n = 0; n < 27; n++) {
        const to = [4, 5, 6].map(
          (k, i) =>
            strand(SECOND[k]!, true).filter(({ at }) => at[2] > LOW - 9)[
              Math.floor(n / 3 ** i) % 3
            ]!,
        );
        const [p, q]: [P3[], P3[]] = [[], []];
        from.forEach(({ list }, i) => {
          const places = new Map(to[i]!.list.map((one) => [one.number, one.at]));
          for (const { number, at } of list) {
            if (!places.has(number)) continue;
            p.push(at);
            q.push(places.get(number)!);
          }
        });
        const motion = superpose(p, q);
        const rms = Math.sqrt(
          p.reduce((sum, at, i) => sum + Math.hypot(...sub(apply(motion, at), q[i]!)) ** 2, 0) /
            p.length,
        );
        if (!best || rms < best.rms) best = { rms, motion };
      }
      const { rms, motion } = best!;
      console.log(`blade: the third tube fits the second within ${rms.toFixed(2)} nm`);

      /** From the middle of the barrel to the axis of the first tube. It is 235 nm wide in all. */
      const FAR = 80;
      const mean = (places: [number, number][]) =>
        [0, 1].map((k) => places.reduce((sum, one) => sum + one[k]!, 0) / places.length);
      const [ax, ay] = mean(FIRST) as [number, number];
      const into = frame([ax, ay - FAR, LOW + repeat / 2], [0, 0, 1], [0, 1, 0]);
      const second = SECOND.flatMap((place) => pairOf(place).flatMap(({ list }) => list));
      const tubes = {
        bladeA: FIRST.flatMap((place) => pairOf(place).flatMap(({ list }) => list)),
        bladeB: second,
        bladeC: moved(second, motion),
      };
      Object.entries(tubes).forEach(([id, residues], k) => {
        const placed = moved(residues, into);
        const far = placed.reduce((most, { at }) => Math.max(most, Math.hypot(at[0], at[2])), 0);
        write(id, '8J07', placed, 4.4, {
          keep: true,
          partOf: (one) => 2 * k + (isAlpha(one) ? 1 : 0),
          marks: { repeat, middle: middle(placed) },
        });
        console.log(`  up to ${far.toFixed(1)} nm from the middle of the barrel`);
      });
    },
    /**
     * One tubulin pair, with fewer balls than `tubulin`. The origin is on the axis of the tube, and up
     * is the way in which a tube grows: the GTP of each alpha lies between it and its own beta.
     */
    looseTubulin: async () => {
      const { residues } = await fetchEntry('3JAL');
      const chain = (id: string) => residues.filter((one) => one.chain === id);
      const pair = [...chain('E'), ...chain('G')];
      const next = [...'JCLAK']
        .map((id) => screwOf(onto(chain('E'), chain(id))))
        .find(({ angle, rise }) => Math.abs(angle - 0.483) < 0.05 && Math.abs(rise) < 2)!;
      const up = unit(sub(middle(chain('G')), middle(chain('E'))));
      const at = middle(pair);
      const flat = add(next.on, times(next.axis, dot(sub(at, next.on), next.axis)));
      const same = dot(next.axis, up) > 0 ? 1 : -1;
      write('looseTubulin', '3JAL', moved(pair, frame(flat, up, sub(at, flat))), 4.4, {
        keep: true,
        partOf: ({ chain: id }) => (id === 'E' ? 1 : 0),
        marks: {
          out: Math.hypot(...sub(at, flat)),
          turn: same * next.angle,
          rise: same * next.rise,
          repeat: Math.hypot(...sub(middle(chain('J')), middle(chain('E')))),
        },
      });
    },
    /** The ring from which a tube grows. Up is the way in which it does. */
    seedRing: async () => {
      const all = await fetchEntry('6V6S');
      const gamma = names(all, /gamma-1/);
      const ring = [...'abcdefghijklmt'].map((id) =>
        middle(all.residues.filter(({ chain }) => chain === id)),
      );
      // The way through a ring, whichever way it runs.
      const centre = times(ring.reduce(add), 1 / ring.length);
      const through = unit(
        ring
          .slice(1)
          .map((one, i) => cross(sub(ring[i]!, centre), sub(one, centre)))
          .reduce(add),
      );
      const rest = middle(all.residues.filter((one) => !gamma(one)));
      const up = dot(sub(centre, rest), through) > 0 ? through : times(through, -1);
      const wide = ring.map((one) => Math.hypot(...cross(sub(one, centre), up)));
      console.log('seedRing: from the axis', wide.map((x) => x.toFixed(1)).join(' '));
      write('seedRing', '6V6S', moved(all.residues, frame(centre, up)), 5, {
        keep: true,
        partOf: (one) => (gamma(one) ? 1 : 0),
      });
    },
    /** A ninth of two rings of the cartwheel. The axis is y, and `end` is where the spoke goes on. */
    wheelPart: async () => {
      const all = await fetchEntry('9ZMK');
      const { axis, on, angle, rise } = screwOf(onto(only(all, 'A'), only(all, 'G')));
      console.log(`wheelPart: turns by ${((angle * 180) / Math.PI).toFixed(1)}, rises ${rise}`);
      const part = only(all, 'A B C D');
      const at = middle(part);
      const flat = add(on, times(axis, dot(sub(at, on), axis)));
      const placed = moved(part, frame(flat, axis, sub(at, flat)));
      const ends = [...'ABCD'].map((id) => placed.filter(({ chain }) => chain === id).at(-1)!.at);
      write('wheelPart', '9ZMK', placed, 2.4, {
        keep: true,
        partOf: () => 0,
        marks: { end: times(ends.reduce(add), 1 / 4) },
      });
    },
  };
};
