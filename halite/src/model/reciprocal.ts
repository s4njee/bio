import {
  add,
  type Crystal,
  formatIndices,
  type Indices,
  isLit,
  length,
  normalize,
  normalOf,
  NOTHING,
  reachFor,
  scale,
  sphereMiddle,
  type Spot,
  spotsOf,
  subtract,
  turned,
  type Vec3,
} from '../crystal';
import type { Ball, Rod, Scene, SceneLabel, Tip } from '../engine';
import { AXES, CELL, SPOTS } from '../ui/theme/element-colors';
import type { CrystalObject, ReciprocalView } from './types';

/** So many points are a lattice to look at, and not a cloud. */
const POINTS = 420;
/** How far the outermost point is from the middle in the picture. */
const SIZE = 9;

const known = new WeakMap<Crystal, { reach: number; spots: readonly Spot[] }>();

/** The points that are drawn for a crystal, and how far they go. */
export function shownSpots(crystal: Crystal): { reach: number; spots: readonly Spot[] } {
  let found = known.get(crystal);
  if (!found) {
    const reach = reachFor(crystal.cell, POINTS);
    known.set(crystal, (found = { reach, spots: spotsOf(crystal, reach) }));
  }
  return found;
}

const isIn = (hkl: Indices, zone: Indices) =>
  hkl.reduce((sum, n, i) => sum + n * zone[i]!, 0) === 0;

/** The sets of planes that scatter as the crystal is turned now, and the angle 2θ of each beam. */
export function litSpots(
  crystal: Crystal,
  { wavelength, turn }: Pick<ReciprocalView, 'wavelength' | 'turn'>,
): (Spot & { angle: number })[] {
  return shownSpots(crystal)
    .spots.filter(({ at, strength }) => strength > NOTHING && isLit(at, wavelength, turn))
    .map((spot) => ({
      ...spot,
      angle: (2 * Math.asin(Math.min(1, (length(spot.at) * wavelength) / 2)) * 180) / Math.PI,
    }))
    .sort((p, q) => q.strength - p.strength);
}

const radiusFor = (strength: number) => (strength > NOTHING ? 0.1 + 0.26 * strength ** 0.3 : 0.055);

/** One point for each set of planes, and the sphere that says which of them scatter. */
export function reciprocalScene({ crystal }: CrystalObject, view: ReciprocalView): Scene {
  const { cell } = crystal;
  const { reach, spots } = shownSpots(crystal);
  const factor = SIZE / reach;
  const { zone, sphere, wavelength, turn } = view;
  const place = (at: Vec3): Vec3 => scale(turned(at, turn), factor);
  const balls: Ball[] = [];
  const rods: Rod[] = [];
  const tips: Tip[] = [];
  const labels: SceneLabel[] = [];
  const lit = new Set(sphere ? litSpots(crystal, view).map(({ hkl }) => hkl.join()) : []);
  const drawn = spots.filter(({ hkl }) => !zone || isIn(hkl, zone));
  const named = new Set(
    // In a flat layer there is room to name the innermost points.
    zone
      ? drawn
          .filter(({ strength }) => strength > NOTHING)
          .sort((p, q) => length(p.at) - length(q.at))
          .slice(0, 12)
          .map(({ hkl }) => hkl.join())
      : [],
  );
  for (const { hkl, at, strength } of drawn) {
    const key = hkl.join();
    const isOn = lit.has(key);
    const radius = radiusFor(strength) + (isOn ? 0.06 : 0);
    const position = place(at);
    balls.push({
      key: `spot ${key}`,
      position,
      radius,
      color: isOn ? SPOTS.lit : strength > NOTHING ? SPOTS.some : SPOTS.none,
    });
    if (isOn || named.has(key))
      labels.push({ position, text: formatIndices(hkl), radius, kind: 'label-direction' });
  }
  balls.push({ key: 'spot 0,0,0', position: [0, 0, 0], radius: 0.24, color: 0xffffff });

  (['a', 'b', 'c'] as const).forEach((name, i) => {
    const hkl = [0, 1, 2].map((k) => (k === i ? 1 : 0)) as unknown as Indices;
    if (zone && !isIn(hkl, zone)) return;
    const to = place(normalOf(cell, hkl));
    rods.push({ key: `axis ${name}`, from: [0, 0, 0], to, radius: 0.045, color: AXES[name] });
    if (!named.has(hkl.join()))
      labels.push({
        position: scale(to, 0.55),
        text: `${name}*`,
        radius: 0.4,
        kind: `axis-${name}`,
      });
  });

  if (!sphere) return { balls, rods, patches: [], tips, labels, centre: [0, 0, 0], radius: SIZE };

  const middle = scale(sphereMiddle(wavelength), factor);
  const radius = factor / wavelength;
  balls.push({ key: 'sphere', position: middle, radius, color: SPOTS.lit, alpha: 0.16 });
  rods.push({
    key: 'beam in',
    from: subtract(middle, [radius + 2, 0, 0]),
    to: middle,
    radius: 0.06,
    color: SPOTS.beam,
  });
  const beam = (key: string, to: Vec3, color: number, width: number) => {
    const axis = normalize(subtract(to, middle));
    const neck = subtract(to, scale(axis, 0.75));
    rods.push({ key, from: middle, to: neck, radius: width, color });
    tips.push({ from: neck, to: subtract(to, scale(axis, 0.3)), radius: 2.6 * width, color });
  };
  beam('beam on', [0, 0, 0], SPOTS.beam, 0.05);
  for (const { hkl, at } of drawn)
    if (lit.has(hkl.join())) beam(`beam ${hkl.join()}`, place(at), SPOTS.lit, 0.045);

  // The crystal itself, as one of its cells.
  const longest = Math.max(...cell.vectors.map(length));
  const edges = cell.vectors.map((v) => scale(turned(v, turn), 1.5 / longest));
  const corner = (n: number) =>
    edges.reduce((sum, edge, i) => add(sum, scale(edge, ((n >> i) & 1) - 0.5)), middle);
  for (let n = 0; n < 8; n++)
    for (const axis of [0, 1, 2])
      if (!((n >> axis) & 1))
        rods.push({
          key: `crystal ${n} ${axis}`,
          from: corner(n),
          to: corner(n | (1 << axis)),
          radius: 0.05,
          color: CELL,
        });
  const [left, right] = [Math.min(-SIZE, -2 * radius), SIZE];
  return {
    balls,
    rods,
    patches: [],
    tips,
    labels,
    centre: [(left + right) / 2, 0, 0],
    radius: (right - left) / 2,
  };
}
