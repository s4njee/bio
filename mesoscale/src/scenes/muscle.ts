import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { curveThrough, type Beads } from './curves';
import {
  about,
  after,
  by,
  length,
  minus,
  plus,
  type Q,
  toAxes,
  turned,
  unit,
  type V3,
} from './turns';

/** From one thick thread to the next, measured in muscle: 45 nm. */
const APART = 45;
const UP: V3 = [0, 1, 0];

/** The threads run towards you: up, in the shapes, is z. */
const ALONG: Q = toAxes([1, 0, 0], [0, 0, 1]);

const near = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Thick and thin threads of heart muscle, some of the heads pulling. */
export function muscle(structures: Structures, seed: number): Built {
  const [w, h, d] = [150, 150, 216] as const;
  const builder = new Builder(structures, [w, h, d], [false, false, false], seed);
  const { random } = builder;
  const { rise, turn, repeat } = structures.heartActin!.marks as Record<
    'rise' | 'turn' | 'repeat',
    number
  >;
  const long = (structures.thickTails!.marks as Record<'repeat', number>).repeat;
  const { end } = structures.pullingHeads!.marks as unknown as { end: V3 };

  // One thick thread and the six around it, with a thin one in the middle of every three. They are
  // cut like the layers of a cable, so that each can be seen.
  const thick: V3[] = [[0, 0, 0]];
  const thin: V3[] = [];
  const inThird = APART / Math.sqrt(3);
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k * Math.PI) / 3, ((k + 0.5) * Math.PI) / 3];
    thick.push([APART * Math.cos(a), APART * Math.sin(a), 0]);
    thin.push([inThird * Math.cos(b), inThird * Math.sin(b), 0]);
    // Between two of the outer ones.
    thin.push([2 * inThird * Math.cos(b), 2 * inThird * Math.sin(b), 0]);
  }
  /** Where each layer is cut. */
  const front = (x: number, y: number) => {
    const out = Math.hypot(x, y);
    return out < 10 ? 2 * long : out < 30 ? 64 : out < 48 ? long : 28;
  };

  /** Where in a frame along y a place is, once the thread lies along z. */
  const lie = (at: V3, spin: number) => {
    const q = after(ALONG, about(UP, spin));
    return { q, put: (p: V3, y = 0): V3 => plus(at, turned(q, [p[0], p[1] + y, p[2]])) };
  };

  // Every pair of heads of the thick threads, and where it could leave from.
  interface Pair {
    readonly thread: V3;
    readonly ring: number;
    readonly at: V3;
    readonly q: Q;
    readonly hinge: V3;
    free: boolean;
  }
  const pairs: Pair[] = [];
  const levels = [-1, 0, 1, 2].map((k) => (k - 0.5) * long);
  for (const thread of thick) {
    const { q, put } = lie(thread, 0);
    for (const y of levels) {
      if (y + long / 2 > front(thread[0], thread[1]) + 1) continue;
      builder.add('thickThread', put([0, y, 0]), q, { shape: 'thickTails' });
      builder.add('titin', put([0, y, 0]), q);
      builder.add('bindingC', put([0, y, 0]), q);
      for (let k = 0; k < 3; k++) {
        const third = lie(thread, (2 * Math.PI * k) / 3);
        for (let ring = 0; ring < 3; ring++) {
          const { hinge } = structures[`restingHeads${ring}`]!.marks as unknown as { hinge: V3 };
          pairs.push({
            thread,
            ring,
            at: third.put([0, y, 0]),
            q: third.q,
            hinge: third.put(hinge, y),
            free: true,
          });
        }
      }
    }
  }

  const threads: Beads = [];
  const pull = (pair: Pair, to: V3) => {
    const mid = plus(by(plus(pair.hinge, to), 0.5), by(unit(minus(to, pair.thread)), 0.6));
    for (const at of curveThrough([pair.hinge, mid, to], 0.7)) threads.push([...at, 0.75, 0]);
  };

  for (const thread of thin) {
    const count = Math.ceil(d / repeat / 2);
    for (let k = -count; k <= count; k++) {
      // After fourteen steps the thread is back nearly where it was.
      const spin = lie(thread, 14 * k * turn);
      const y = k * repeat;
      if (y + repeat / 2 > front(thread[0], thread[1]) + 6 || y - repeat / 2 < -d / 2 - 2) continue;
      builder.add('thinThread', spin.put([0, y, 0]), spin.q, { shape: 'heartActin' });
      builder.add('tropomyosin', spin.put([0, y, 0]), spin.q);
      builder.add('troponin', spin.put([0, y, 0]), spin.q);
    }
    const last: { y: number; angle: number }[] = [];
    const many = Math.floor((d / 2 - 14) / rise);
    for (let i = -many; i <= many; i++) {
      if (i * rise > front(thread[0], thread[1]) - 12) break;
      const site = lie(thread, i * turn);
      const tip = site.put([0, i * rise, 0]);
      const out = site.put(end, i * rise);
      const angle = Math.atan2(out[1] - tip[1], out[0] - tip[0]);
      const target = thick.find(
        (one) =>
          length(minus([one[0], one[1], 0], [thread[0], thread[1], 0])) < 30 &&
          near(angle, Math.atan2(one[1] - thread[1], one[0] - thread[0])) < 0.32,
      );
      if (!target || last.some((o) => Math.abs(o.y - i * rise) < 15 && near(o.angle, angle) < 1))
        continue;
      if (random() > 0.55) continue;
      const from = pairs
        .filter((one) => one.free && one.thread === target)
        .map((one) => ({ one, far: length(minus(one.hinge, out)) }))
        .sort((a, b) => a.far - b.far)[0];
      if (!from || from.far > 12.5) continue;
      from.one.free = false;
      last.push({ y: i * rise, angle });
      builder.add('pulling', tip, site.q, { shape: 'pullingHeads', tremble: 0.15 });
      pull(from.one, out);
    }
  }
  for (const { free, at, q, ring } of pairs) {
    if (free) builder.add('resting', at, q, { shape: `restingHeads${ring}`, tremble: 0.1 });
  }
  if (threads.length) builder.addOwn('neck', 'necks', threads);

  return builder.finish([
    {
      room: (x, y, z) => Math.min(66 - Math.hypot(x, y), (front(x, y) + 6 - z) * 0.7),
      usual: 0.01,
      known: [],
      rest: [
        ['myoglobin', 0.5],
        ['creatineKinase', 0.5],
      ],
    },
  ]);
}
