import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { curveThrough, wayAt } from './curves';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { about, between, by, cross, dot, minus, plus, turned, unit, type V3 } from './turns';

const UP: V3 = [0, 1, 0];
/** From the middle of a membrane of large lipids to where swimmers stop. */
const SKIN = 2.6;
/** The skin of the cell is the floor, and its inside is above. */
const FLOOR = -31;
/** The middle of the springs. They lie on what ties them to the skin. */
const NET = FLOOR + 15;
/** From one knot to the next, when the cell is not stretched. */
const MESH = 72;
/** Links in each of the two strands of a spring. Four make one turn. */
const LINKS = 37;
/** From one link to the next in a strand. */
const LINK = 5;

/** The skin of a red blood cell from within: a net of springs, under a sea of haemoglobin. */
export function redcell(structures: Structures, seed: number): Built {
  const size = [250, 80, 220] as const;
  const [w, h, d] = size;
  const builder = new Builder(structures, size, [false, false, false], seed);
  const { random } = builder;
  const inBox = ([x, , z]: V3, rim: number) =>
    Math.abs(x) < w / 2 - rim && Math.abs(z) < d / 2 - rim;

  // Knots, six neighbours to each. The net runs on beyond what is shown.
  const { ends } = structures.knot!.marks as { ends: readonly number[] };
  const end = (i: number): V3 => [ends[3 * i]!, ends[3 * i + 1]!, ends[3 * i + 2]!];
  /** Three springs start on each side of a knot, in this order along it. */
  const sides = [
    [0, 2, 6],
    [1, 3, 7],
  ].map((list) => list.map(end));
  interface Knot {
    readonly at: V3;
    readonly angle: number;
  }
  const knots = new Map<string, Knot>();
  for (let j = -4; j <= 4; j++) {
    for (let i = -4; i <= 4; i++) {
      const at: V3 = [
        (i + (j % 2 ? 0.5 : 0)) * MESH + 14 + 9 * (random() - 0.5),
        NET + 1.5 * (random() - 0.5),
        j * MESH * (Math.sqrt(3) / 2) - 6 + 9 * (random() - 0.5),
      ];
      // Between two of its neighbours, so that three lie on each side.
      const angle = Math.PI / 6 + (Math.PI / 3) * Math.floor(6 * random()) + 0.3 * (random() - 0.5);
      knots.set(`${i},${j}`, { at, angle });
    }
  }
  /** The three on the same side as `to`, by how far along the knot they lie. */
  const around = (i: number, j: number): string[] => {
    const o = j % 2 ? 1 : 0;
    return [
      [i - 1, j],
      [i + 1, j],
      [i - 1 + o, j - 1],
      [i + o, j - 1],
      [i - 1 + o, j + 1],
      [i + o, j + 1],
    ].map((one) => one.join(','));
  };
  const startOf = (key: string, to: string): V3 | null => {
    const knot = knots.get(key)!;
    const [i, j] = key.split(',').map(Number) as [number, number];
    const near = around(i, j);
    if (!near.every((one) => knots.has(one))) return null;
    const local = (one: string) =>
      turned(about(UP, -knot.angle), minus(knots.get(one)!.at, knot.at));
    const side = local(to)[2] > 0 ? 0 : 1;
    const same = near
      .filter((one) => local(one)[2] > 0 === (side === 0))
      .sort((a, b) => local(b)[0] - local(a)[0]);
    const place = sides[side]![Math.min(2, same.indexOf(to))]!;
    return plus(knot.at, turned(about(UP, knot.angle), place));
  };

  for (const { at, angle } of knots.values()) {
    if (inBox(at, 12)) builder.add('knot', at, about(UP, angle), { tremble: 0.15 });
  }

  // Each spring is two strands wound around each other, with room between them.
  const { beads } = structures.springLink!;
  for (const part of [0, 1]) {
    builder.addShape(
      `spring${part}`,
      Array.from({ length: beads.length / 4 }, (_, i) => [
        beads[4 * i]!,
        beads[4 * i + 1]!,
        beads[4 * i + 2]!,
        beads[4 * i + 3]!,
        part,
      ]),
    );
  }
  const middles: { at: V3; way: V3 }[] = [];
  for (const [key, knot] of knots) {
    const [i, j] = key.split(',').map(Number) as [number, number];
    for (const other of around(i, j)) {
      if (other <= key || !knots.has(other)) continue;
      const [a, b] = [startOf(key, other), startOf(other, key)];
      if (!a || !b) continue;
      const straight = unit(minus(b, a));
      const aside = by(unit(cross(straight, UP)), 9 * (random() - 0.5));
      const mid = plus(plus(by(plus(a, b), 0.5), aside), [0, 1.5 * random(), 0]);
      const outA = plus(a, by(unit(plus(minus(a, knot.at), by(straight, 6))), 5));
      const outB = plus(b, by(unit(plus(minus(b, knots.get(other)!.at), by(straight, -6))), 5));
      const curve = curveThrough([a, outA, mid, outB, b], 0.5);
      const step = (curve.length - 1) / LINKS;
      const along = step * 0.5;
      // The shorter the spring, the wider it is.
      const wide = Math.sqrt(Math.max(1, LINK ** 2 - along ** 2) / 2);
      let side: V3 = unit(cross(straight, UP));
      const line: { at: V3; side: V3; way: V3 }[] = [];
      for (let n = 0; n < curve.length; n++) {
        const way = wayAt(curve, n);
        side = unit(minus(side, by(way, dot(side, way))));
        line.push({ at: curve[n]!, side, way });
      }
      const first = 6 * random();
      const spotOf = (n: number, strand: number): V3 => {
        const one = line[Math.max(0, Math.min(line.length - 1, Math.round(n * step)))]!;
        const angle = first + (Math.PI / 2) * n + Math.PI * strand;
        // It closes up where it is held.
        const r = wide * Math.min(1, 0.35 + n / 4, 0.35 + (LINKS - n) / 4);
        return plus(
          one.at,
          plus(
            by(one.side, r * Math.cos(angle)),
            by(cross(one.way, one.side), r * Math.sin(angle)),
          ),
        );
      };
      for (const strand of [0, 1]) {
        for (let n = 0; n < LINKS; n++) {
          const [p, q] = [spotOf(n, strand), spotOf(n + 1, strand)];
          const at = by(plus(p, q), 0.5);
          if (!inBox(at, 2)) continue;
          builder.add('spectrin', at, between(UP, minus(q, p)), {
            shape: `spring${strand}`,
            tremble: 0.2,
          });
        }
      }
      middles.push({ at: line[Math.floor(line.length / 2)]!.at, way: straight });
    }
  }

  // What ties the springs to the skin: near the middle of each.
  const taken: V3[] = [];
  for (const { at, way } of middles) {
    const foot: V3 = plus([at[0], FLOOR, at[2]], by([way[0], 0, way[2]], 6 * (random() - 0.5)));
    if (!inBox(foot, 13)) continue;
    taken.push(foot);
    builder.add('ankyrinComplex', foot, about(UP, 6 * random()), {
      membrane: true,
      tremble: 0.1,
    });
  }
  const sites: { at: V3; apart: number }[] = taken.map((at) => ({ at, apart: 13 }));
  const put = (id: string, count: number, apart: number) => {
    for (let tries = 0, made = 0; tries < 80 * count && made < count; tries++) {
      const at: V3 = [w * (random() - 0.5), FLOOR, d * (random() - 0.5)];
      if (!inBox(at, 6)) continue;
      if (sites.some((o) => Math.hypot(o.at[0] - at[0], o.at[2] - at[2]) < o.apart + apart)) {
        continue;
      }
      sites.push({ at, apart });
      made++;
      builder.add(id, at, about(UP, 6 * random()), { membrane: true });
    }
  };
  put('band3', 105, 5);
  put('glut1', 110, 2.8);

  builder.addShape('redLipid', largeLipid(1.08));
  const spots = function* (): Generator<Spot> {
    for (const [x, z] of spread(w, d, 1.75, random)) yield { at: [x, FLOOR, z], normal: UP };
  };
  addLipids(builder, spots(), { shape: 'redLipid' });

  return builder.finish([
    {
      room: (_x, y) => Math.min(y - FLOOR - SKIN, h / 2 - y),
      usual: 0.32,
      known: [
        ['carbonicAnhydrase', 11_000],
        ['peroxiredoxin', 14_000],
      ],
      rest: [['haemoglobin', 1]],
    },
  ]);
}
