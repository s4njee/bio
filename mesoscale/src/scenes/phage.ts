import type { Structures } from '../molecules/shapes';
import { Builder, type Built } from './build';
import { type Beads, curveThrough, wander } from './curves';
import { addLipids, largeLipid, type Spot, spread } from './membrane';
import { inBacterium } from './places';
import { about, by, minus, plus, type Q, STILL, unit, type V3 } from './turns';

const UP: V3 = [0, 1, 0];
/** From the middle of a membrane of large lipids to where swimmers stop. */
const HALF = 2.6;
/** Heights of the middles of both membranes, and of the wall between them. */
const OUTER = -96;
const INNER = OUTER - 23;
const WALL = OUTER - 9;

/** The first has just landed, and the second has already pierced the skin. */
const LANDED: V3 = [-88, OUTER + 37, -58];
const PIERCED: V3 = [66, OUTER + 35, 0];
/** How far the inner skin comes up to meet the needle. */
const BULGE = 7;

/** Room for DNA in a head: how wide it is at a height from its middle. */
const wideAt = (y: number) => {
  const away = Math.abs(y);
  return away < 26 ? 35 : 35 - (away - 26) * 1.02;
};

/** DNA in layers, from the shell inwards, as one thread that winds up and down. */
function wound(middle: number, innermost: number): Beads {
  const beads: Beads = [];
  const APART = 2.7;
  for (let r = 34.4, way = 1; r > innermost; r -= APART, way = -way) {
    // Where the head is as wide as this layer.
    const top = 26 + (35 - r) / 1.02;
    let angle = 0;
    for (let y = -top; y < top;) {
      const wide = Math.min(r, wideAt(y) - 0.6);
      const step = 1.75 / wide;
      beads.push([wide * Math.cos(angle), middle + way * y, wide * Math.sin(angle), 1.05, 0]);
      angle += step;
      y += (APART * step) / (2 * Math.PI);
    }
  }
  return beads;
}

/** A virus of bacteria, landing on one: before and after its spring has snapped. */
export function phage(structures: Structures, seed: number): Built {
  const [w, h, d] = [420, 330, 190] as const;
  const builder = new Builder(structures, [w, h, d], [true, false, true], seed);
  const { random } = builder;

  const around = (
    molecule: string,
    shape: string,
    at: V3,
    parts: number,
    options: { membrane?: boolean } = {},
  ) => {
    for (let k = 0; k < parts; k++) {
      builder.add(molecule, at, about(UP, (2 * Math.PI * k) / parts), { shape, ...options });
    }
  };
  const { low, high } = structures.phageHead!.marks as Record<'low' | 'high', number>;
  const heart = (low + high) / 2;

  /** Legs from the plate up to a knee, and down to the skin. */
  const legs = (id: string, at: V3, hip: number, angles: readonly number[]) => {
    const beads: Beads = [];
    const floor = OUTER + 3;
    for (const angle of angles) {
      const out: V3 = [Math.cos(angle), 0, Math.sin(angle)];
      const from = plus(at, plus(by(out, 17), [0, hip, 0]));
      // Two rods, 70 and 75 nm long. The foot stands on the skin.
      const rise = 44 + 6 * (random() - 0.5);
      const knee = plus(from, plus(by(out, Math.sqrt(70 ** 2 - rise ** 2)), [0, rise, 0]));
      const fall = Math.min(74.5, knee[1] - floor);
      const foot = plus(knee, plus(by(out, Math.sqrt(75 ** 2 - fall ** 2)), [0, -fall, 0]));
      const rod = (p: V3, q: V3, thick: number, part: number) => {
        const way = minus(q, p);
        const n = Math.round(Math.hypot(...way) / 1.5);
        for (let i = 0; i <= n; i++) {
          // Small swellings along it, as in life.
          const swell = i % 5 === 0 ? 0.35 : 0;
          beads.push([...plus(p, by(way, i / n)), thick + swell, part]);
        }
      };
      rod(from, knee, 1.7, 0);
      beads.push([...knee, 2.6, 0]);
      rod(knee, foot, 1.35, 0);
      beads.push([...foot, 2, 0]);
    }
    builder.addOwn('longFibre', id, beads);
  };

  // The one that has just landed.
  around('phageHead', 'phageHead', LANDED, 5);
  around('phageNeck', 'phageNeck', LANDED, 6);
  around('sheath', 'sheath', LANDED, 6);
  around('tailTube', 'tailTube', LANDED, 6);
  around('plate', 'landingPlate', LANDED, 6);
  around('plate', 'phageHub', LANDED, 3);
  legs('legsLanded', LANDED, -2, [0.25, 1.3, 2.35, 3.4, 4.45, 5.5]);
  builder.addShape('woundFull', wound(heart, 1.5));
  builder.add('phageDna', LANDED, STILL, { shape: 'woundFull', solid: false });

  // The one that has pierced the skin. Its sheath is short, so all above it is lower.
  const cap = (structures.sheathShort!.marks as Record<'cap', number>).cap;
  // The ring that ends the tube is this high in the frame of the stretched tail.
  const drop: V3 = plus(PIERCED, [0, cap - 92.5, 0]);
  around('phageHead', 'phageHead', drop, 5);
  around('phageNeck', 'phageNeck', drop, 6);
  around('sheath', 'sheathShort', PIERCED, 6);
  around('tailTube', 'tailTube', drop, 6, { membrane: true });
  around('tailTube', 'phageTip', drop, 3, { membrane: true });
  around('plate', 'landingStar', PIERCED, 6);
  legs('legsPierced', PIERCED, 0, [0.62, 1.67, 2.71, 3.76, 4.81, 5.86]);
  builder.addShape('woundHalf', wound(heart, 17));
  builder.add('phageDna', drop, STILL, { shape: 'woundHalf', solid: false });

  // One thread from the head through the needle and into the cell.
  const top = drop[1] + heart;
  const line: V3[] = [
    plus(PIERCED, [15, top - PIERCED[1] + 12, -8]),
    plus(PIERCED, [4, top - PIERCED[1] + 16, -11]),
    plus(PIERCED, [-7, top - PIERCED[1] + 2, -5]),
    plus(PIERCED, [1, top - PIERCED[1] - 22, -1]),
    [PIERCED[0], drop[1] + low + 4, 0],
    [PIERCED[0], drop[1] + 40, 0],
    [PIERCED[0], drop[1], 0],
    [PIERCED[0], drop[1] - 12, -1],
    [PIERCED[0] - 6, INNER - 13, -5],
    [PIERCED[0] - 26, INNER - 17, -10],
    [PIERCED[0] - 40, INNER - 27, -8],
    [PIERCED[0] - 22, INNER - 34, -5],
    [PIERCED[0] + 6, INNER - 30, -9],
    [PIERCED[0] + 24, INNER - 22, -14],
    [PIERCED[0] + 42, INNER - 29, -10],
  ];
  builder.addOwn(
    'phageDna',
    'threadIn',
    curveThrough(line, 1.5).map((at): [number, number, number, number, number] => [...at, 1.05, 0]),
  );

  // Pins from the points of the star down to the skin.
  const pins: Beads = [];
  for (let k = 0; k < 6; k++) {
    const angle = (2 * Math.PI * k) / 6 + 0.3;
    const p = plus(PIERCED, [27 * Math.cos(angle), -9, 27 * Math.sin(angle)]);
    const q: V3 = [
      PIERCED[0] + 40 * Math.cos(angle + 0.35),
      OUTER + 3,
      40 * Math.sin(angle + 0.35),
    ];
    const n = 17;
    for (let i = 0; i <= n; i++) {
      pins.push([...plus(p, by(minus(q, p), i / n)), i > n - 3 ? 2.1 : 1.45, 0]);
    }
  }
  builder.addOwn('shortFibre', 'pins', pins);

  // The wall of the bacterium.
  const far = (x: number, z: number) => Math.hypot(x - PIERCED[0], z - PIERCED[2]);
  const innerAt = (x: number, z: number) => INNER + BULGE * Math.exp(-((far(x, z) / 15) ** 2));
  const spin = (): Q => about(UP, 2 * Math.PI * random());
  const sites: V3[] = [];
  const put = (id: string, y: number, count: number, apart: number, upsideDown = false) => {
    for (let tries = 0, made = 0; tries < 60 * count && made < count; tries++) {
      const at: V3 = [w * (random() - 0.5), y, d * (random() - 0.5)];
      if (far(at[0], at[2]) < 24) continue;
      if (sites.some((o) => o[1] === y && Math.hypot(o[0] - at[0], o[2] - at[2]) < apart)) continue;
      sites.push(at);
      made++;
      const q = spin();
      // Gates near the cut, which is through the middle, stand right at it, to be seen.
      const isShown = id === 'ompf' && at[2] > -8 && at[2] < 0;
      const place: V3 = isShown ? [at[0], y, -1.5] : at;
      builder.add(id, place, upsideDown ? [q[3], 0, -q[1], 0] : q, { membrane: true });
    }
  };
  put('ompf', OUTER, 95, 11);
  put('synthase', INNER, 16, 16, true);
  put('maltose', INNER, 34, 14);
  builder.addShape('wallLipid', largeLipid(1.08));
  for (const y of [OUTER, INNER]) {
    const spots = function* (): Generator<Spot> {
      for (const [x, z] of spread(w, d, 1.75, random)) {
        if (y === OUTER) yield { at: [x, y, z], normal: UP };
        else {
          const e = 0.5;
          const slope = (a: number, b: number) =>
            (innerAt(x + a, z + b) - innerAt(x - a, z - b)) / (2 * e);
          yield { at: [x, innerAt(x, z), z], normal: unit([-slope(e, 0), 1, -slope(0, e)]) };
        }
      }
    };
    addLipids(builder, spots(), { shape: 'wallLipid' });
  }

  const isFree = builder.lipidRoom();
  const chains = Array.from({ length: 6 }, (_, k) => {
    const id = `sugar${k}`;
    builder.addShape(
      id,
      wander([0, 0, 0], UP, 6 + Math.floor(7 * random()), random, {
        step: 1,
        radius: 0.6,
        stiff: 0.62,
        inside: ([, y]) => y > 0,
      }),
    );
    return id;
  });
  for (const [x, z] of spread(w, d, 9, random)) {
    if (!isFree([x, OUTER + 1.7, z])) continue;
    builder.add('sugar', [x, OUTER + 2.4, z], spin(), {
      shape: chains[Math.floor(chains.length * random())]!,
      joined: true,
      tremble: 0.3,
      solid: false,
    });
  }

  // The wall between: strands of sugar, with a hole where the needle went through.
  const net: Beads = [];
  const strands = 40;
  for (let j = 0; j < strands; j++) {
    const z0 = ((j + 0.5) / strands - 0.5) * d;
    let gap = Math.floor(40 * random());
    for (let x = -w / 2; x < w / 2; x += 1) {
      if (--gap < 0 && gap > -3) continue;
      if (gap <= -3) gap = 20 + Math.floor(40 * random());
      const z = z0 + 0.9 * Math.sin((2 * Math.PI * 9 * x) / w + 2 * j);
      if (far(x, z) < 6.5) continue;
      const y = WALL + 0.7 * Math.sin((2 * Math.PI * 7 * x) / w + 0.3 * z);
      net.push([x, y, z, 0.75, 0]);
      if (random() < 0.16) {
        for (let k = 1; k < 5; k++) net.push([x, y - 0.3, z + (k * d) / strands / 5, 0.5, 1]);
      }
    }
  }
  builder.addOwn('wall', 'wall', net);

  return builder.finish([
    { ...inBacterium((x, y, z) => innerAt(x, z) - HALF - y) },
    {
      room: (x, y, z) => Math.min(OUTER - HALF - y, y - innerAt(x, z) - HALF),
      usual: 0.03,
      known: [],
      rest: [['mbp', 1]],
      stays: true,
    },
  ]);
}
