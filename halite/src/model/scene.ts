import {
  add,
  type Atom,
  Cell,
  centringSteps,
  CHANCES,
  convexHull,
  cutBlock,
  distance,
  dot,
  drawnElements,
  formatIndices,
  holesOf,
  type Indices,
  length,
  mainPacking,
  middle,
  normalize,
  normalOf,
  scale,
  type Site,
  shakingOf,
  sortCorners,
  subtract,
  elementOf,
  cross,
  type Vec3,
} from '../crystal';
import type { Ball, Box, Patch, Rod, Scene, SceneLabel, Tip } from '../engine';
import {
  AXES,
  CELL,
  chargeColor,
  DIRECTION,
  DISTINCT,
  elementColor,
  HOLES,
  LAYER_COLORS,
  MEASURE,
  NEIGHBOUR_COLORS,
  PLANE,
  PRIMITIVE,
  SECOND_PLANE,
  SYMMETRY,
} from '../ui/theme/element-colors';
import {
  neighbourhoodOf,
  neighboursOf,
  type Place,
  placeFromKey,
  placesOf,
  radiusOf,
  shareOf,
} from './atoms';
import { grainFaces } from './grain';
import { layersOf } from './layers';
import { reciprocalScene } from './reciprocal';
import { select, SelectionError } from './selection';
import type { CrystalObject, GrainSide } from './types';

/** Faded atoms are still there to be recognized. */
const FADED = 0.12;
const ROD = 0.09;
const WIRE = 0.035;
const EDGE = 0.022;

const SHARES: Readonly<Record<string, string>> = { 1: '1', 0.5: '½', 0.25: '¼', 0.125: '⅛' };

/** The colour of an atom, by whatever the view colours atoms by. */
export function colorizer(object: CrystalObject): (atom: Atom, fraction: Vec3) => number {
  const { view } = object;
  const own = (site: Site) => view.colors[site.label] ?? view.colors[site.element];
  const byElement = (site: Site) => own(site) ?? elementColor(site.element);
  switch (view.scheme) {
    case 'site':
      return ({ site }) => view.colors[site.label] ?? DISTINCT[site.index % DISTINCT.length]!;
    case 'charge':
      return ({ site }) => chargeColor(site.charge);
    case 'neighbours':
      return (atom) =>
        NEIGHBOUR_COLORS[Math.min(12, neighboursOf(object, atom).length)] ?? 0xc9ced6;
    case 'layer': {
      const layers = layersOf(object);
      return ({ site }, fraction) =>
        layers?.element === site.element
          ? LAYER_COLORS[layers.letterAt(fraction)]
          : byElement(site);
    }
    default:
      return ({ site }) => byElement(site);
  }
}

/** What an atom counts as when only one thing is known about it. */
const labelOf = (kind: string, { atom: { site } }: Place, share: number): string => {
  switch (kind) {
    case 'element':
      return site.occupants.map(({ element }) => element).join('/');
    case 'site':
      return site.label;
    case 'charge':
      return !site.charge
        ? site.element
        : `${site.element}${Math.abs(site.charge) > 1 ? Math.abs(site.charge) : ''}${site.charge > 0 ? '+' : '−'}`;
    default:
      return SHARES[share] ?? '';
  }
};

export interface SceneExtras {
  /** What the pointer is on. */
  readonly names?: Readonly<Record<string, string>>;
}

/** Everything that the engine has to draw for a structure. */
export function buildScene(object: CrystalObject, { names = {} }: SceneExtras = {}): Scene {
  const { crystal, view } = object;
  if (view.reciprocal) return reciprocalScene(object, view.reciprocal);
  if (view.grain) return grainScene(object, view.grain);
  const { cell } = crystal;
  const places = placesOf(object);
  const colorOf = colorizer(object);
  const balls: Ball[] = [];
  const rods: Rod[] = [];
  const patches: Patch[] = [];
  const tips: Tip[] = [];
  const labels: SceneLabel[] = [];

  const chosen = safely(() => select(view.selection, object, places, names));
  const isolated = view.isolated
    ? safely(() => select(view.isolated, object, places, names))
    : null;
  const alphaOf = (place: Place) =>
    isolated && isolated.size > 0 && !isolated.has(place.key)
      ? FADED
      : (view.opacity[place.atom.site.element] ?? 1);

  const sizes = new Map<Site, number>();
  const sizeOf = (site: Site) => {
    let size = sizes.get(site);
    if (size === undefined) {
      const radius = radiusOf(object, site, view.radii);
      size =
        view.style === 'space-filling'
          ? radius
          : view.style === 'wireframe' || view.style === 'ellipsoids'
            ? 0.09
            : 0.2 + 0.22 * Math.min(2, radius);
      // Atoms inside of a polyhedron, and its corners, leave room to see it.
      if (view.polyhedra.length > 0 && view.style === 'ball-and-stick') size *= 0.72;
      sizes.set(site, size);
    }
    return size;
  };

  // Atoms
  const shown = new Map<string, Place>();
  for (const place of places) {
    const { atom, key, position, fraction } = place;
    shown.set(key, place);
    const { site } = atom;
    const axes =
      view.style === 'ellipsoids'
        ? (shakingOf(crystal, crystal.atoms[atom.index]!)?.map((axis) =>
            scale(axis, CHANCES[view.chance]),
          ) as Ball['axes'] | undefined)
        : undefined;
    const radius = axes ? length(axes[0]) : sizeOf(site);
    const partner = site.occupants[1];
    const empty = 1 - site.occupancy;
    const share = partner ? partner.occupancy : empty > 0.02 ? empty : 0;
    balls.push({
      key,
      position,
      radius,
      ...(axes ? { axes } : {}),
      color: colorOf(atom, fraction),
      // The part of a site that is empty shows as a dark slice.
      ...(share > 0
        ? {
            share,
            second: partner
              ? (view.colors[partner.element] ?? elementColor(partner.element))
              : 0x33363f,
          }
        : {}),
      alpha: alphaOf(place),
      marked: chosen.has(key),
    });
    if (view.labels !== 'off' && !(isolated && !isolated.has(key))) {
      const text = labelOf(view.labels, place, shareOf(place, view.repeat));
      if (text) labels.push({ position, text, radius, kind: 'label-atom' });
    }
  }

  // Bonds
  const hood = neighbourhoodOf(crystal, view.limits);
  if (view.bonds && view.style !== 'space-filling' && !view.trim) {
    const radius =
      view.style === 'wireframe' || view.style === 'ellipsoids'
        ? WIRE
        : view.polyhedra.length > 0
          ? ROD * 0.6
          : ROD;
    for (const place of places) {
      for (const neighbour of hood.of(place.atom)) {
        const key = `${neighbour.atom.index}@${add(neighbour.shift, place.shift).join(':')}`;
        const other = shown.get(key);
        if (!other) continue;
        // Each bond is found from both of its ends, unless only one of them counts the other.
        const mutual = hood
          .of(other.atom)
          .some(
            (one) =>
              one.atom.index === place.atom.index &&
              one.shift.every((n, i) => n + neighbour.shift[i]! === 0),
          );
        if (mutual && key < place.key) continue;
        rods.push({
          key: `${place.key}-${key}`,
          from: place.position,
          to: other.position,
          radius,
          color: colorOf(place.atom, place.fraction),
          toColor: colorOf(other.atom, other.fraction),
          alpha: Math.min(alphaOf(place), alphaOf(other)),
        });
      }
    }
    rods.push(...hydrogenBonds(places));
  }

  // Polyhedra
  if (view.polyhedra.length > 0) {
    for (const place of places) {
      const { atom, extra } = place;
      // An atom that took the place of another has the same neighbours.
      const usual = crystal.atoms[atom.index]!.site.element;
      if (extra || !view.polyhedra.includes(usual)) continue;
      const corners = hood
        .of(atom)
        .filter((one) => (one.atom.site.charge ?? 0) * (atom.site.charge ?? 0) <= 0)
        .map((one) => cell.toCartesian(add(one.atom.position, add(one.shift, place.shift))));
      if (corners.length < 4) continue;
      const alpha = alphaOf(place);
      addPolyhedron(
        patches,
        rods,
        corners,
        colorOf(atom, place.fraction),
        0.42 * alpha,
        place.key,
        alpha,
      );
    }
  }

  addCell(object, rods, labels);
  addPlanes(object, patches, rods, tips, labels);
  addHoles(object, places, balls, patches, rods);
  addDefects(object, balls, sizeOf);
  addSymmetry(object, balls, patches, rods);
  addMeasurements(object, rods, labels);

  const { centre, radius } = boundsOf(object, places, balls);
  return {
    balls,
    rods,
    patches,
    tips,
    labels,
    centre,
    radius,
    ...(view.trim ? { box: boxOf(cell, view.repeat) } : {}),
  };
}

/** A selection that no longer fits, because the structure was cut, selects nothing. */
function safely(find: () => Set<string>): Set<string> {
  try {
    return find();
  } catch (error) {
    if (error instanceof SelectionError) return new Set();
    throw error;
  }
}

function boxOf(cell: Cell, repeat: Vec3): Box {
  return cell.reciprocal.map((normal, i) => ({ normal, low: 0, high: repeat[i]! }));
}

function boundsOf(object: CrystalObject, places: readonly Place[], balls: readonly Ball[]) {
  const { crystal, view } = object;
  const centre =
    view.cut?.kind === 'sphere'
      ? (placeFromKey(crystal, view.cut.atom)?.position ?? [0, 0, 0])
      : view.cut && places.length > 0
        ? middle(places.map(({ position }) => position))
        : crystal.cell.toCartesian(scale(view.repeat, 0.5));
  let radius = 1.5;
  balls.forEach(
    (ball) => (radius = Math.max(radius, distance(ball.position, centre) + ball.radius)),
  );
  if (view.cell && !view.cut)
    radius = Math.max(radius, length(subtract(crystal.cell.toCartesian([0, 0, 0]), centre)));
  return { centre, radius };
}

function addPolyhedron(
  patches: Patch[],
  rods: Rod[],
  corners: readonly Vec3[],
  color: number,
  alpha: number,
  key: string,
  edge = 1,
): void {
  const drawn = new Set<string>();
  for (const face of convexHull(corners)) {
    patches.push({ corners: face.corners.map((i) => corners[i]!), color, alpha });
    face.corners.forEach((from, i) => {
      const to = face.corners[(i + 1) % face.corners.length]!;
      const name = [from, to].sort((p, q) => p - q).join();
      if (drawn.has(name)) return;
      drawn.add(name);
      rods.push({
        key: `edge ${key} ${name}`,
        from: corners[from]!,
        to: corners[to]!,
        radius: EDGE,
        color,
        alpha: edge,
      });
    });
  }
}

/** Between a hydrogen that is bonded to an oxygen or nitrogen and the next such atom. */
function hydrogenBonds(places: readonly Place[]): Rod[] {
  const partners = places.filter(({ atom }) => /^[ON]$/.test(atom.site.element));
  const rods: Rod[] = [];
  for (const { atom, position, key } of places) {
    if (atom.site.element !== 'H') continue;
    for (const partner of partners) {
      const d = distance(partner.position, position);
      if (d < 1.45 || d > 2.15) continue;
      // They are close to straight; others are only near by chance.
      const donor = partners.find((one) => distance(one.position, position) < 1.2);
      if (!donor || donor === partner) continue;
      const cos = dot(
        normalize(subtract(donor.position, position)),
        normalize(subtract(partner.position, position)),
      );
      if (cos > -0.75) continue;
      rods.push({
        key: `hydrogen ${key} ${partner.key}`,
        from: position,
        to: partner.position,
        radius: 0.04,
        color: 0x9cc4ff,
        dashes: 5,
      });
    }
  }
  return rods;
}

const CORNERS: readonly Vec3[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
  i & 1,
  (i >> 1) & 1,
  (i >> 2) & 1,
]);

function addBox(
  rods: Rod[],
  cell: Cell,
  at: Vec3,
  color: number,
  radius: number,
  name: string,
  axes: boolean,
) {
  CORNERS.forEach((corner, i) => {
    for (const axis of [0, 1, 2]) {
      if (corner[axis]) continue;
      const end = corner.map((n, k) => (k === axis ? 1 : n)) as unknown as Vec3;
      rods.push({
        key: `${name} ${at.join()} ${i} ${axis}`,
        from: cell.toCartesian(add(at, corner)),
        to: cell.toCartesian(add(at, end)),
        radius,
        color: axes && i === 0 ? [AXES.a, AXES.b, AXES.c][axis]! : color,
      });
    }
  });
}

function addCell(object: CrystalObject, rods: Rod[], labels: SceneLabel[]): void {
  const { crystal, view } = object;
  const { cell } = crystal;
  if (view.cell && view.cut?.kind !== 'sphere') {
    const [n, m, l] = view.repeat;
    const many = n * m * l > 1;
    // In a block of many cells, one of them stands out.
    if (many && n * m * l <= 64) {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++)
          for (let k = 0; k < l; k++)
            if (i || j || k) addBox(rods, cell, [i, j, k], 0x4a4e5a, 0.012, 'cell', false);
    }
    addBox(rods, cell, [0, 0, 0], CELL, 0.028, 'cell', true);
    labels.push({
      position: cell.toCartesian([-0.05, -0.05, -0.05]),
      text: '0',
      radius: 9,
      kind: 'label-axis',
    });
    (['a', 'b', 'c'] as const).forEach((name, i) => {
      const at: Vec3 = [i === 0 ? 0.5 : 0, i === 1 ? 0.5 : 0, i === 2 ? 0.5 : 0];
      const outward =
        i === 2
          ? cell.toCartesian([-0.06, -0.06, 0])
          : cell.toCartesian([i === 1 ? -0.06 : 0, i === 0 ? -0.06 : 0, -0.06]);
      labels.push({
        position: add(cell.toCartesian(at), outward),
        text: name,
        radius: 9,
        kind: `label-axis axis-${name}`,
      });
    });
  }
  if (view.primitive)
    addBox(rods, primitiveCell(object), [0, 0, 0], PRIMITIVE, 0.045, 'primitive', false);
}

/** A crystal as you would hold it, with flat faces. Its size is one that is easy to draw. */
function grainScene({ crystal }: CrystalObject, sides: readonly GrainSide[]): Scene {
  const size = 5;
  const faces = grainFaces(crystal, sides).map(({ corners }) => corners.map((p) => scale(p, size)));
  const ions = crystal.sites.map(({ element }) => elementColor(element));
  const edges = new Map<string, Rod>();
  faces.forEach((corners) =>
    corners.forEach((from, i) => {
      const to = corners[(i + 1) % corners.length]!;
      const key = [from, to]
        .map((p) => p.map((x) => x.toFixed(2)).join())
        .sort()
        .join(' ');
      edges.set(key, { key, from, to, radius: 0.05, color: 0xe6ebf5 });
    }),
  );
  return {
    balls: [],
    rods: [...edges.values()],
    patches: faces.map((corners) => ({
      corners,
      color: mixColors(ions[0] ?? CELL, 0xdfe8f5),
      alpha: 0.55,
    })),
    tips: [],
    labels: [],
    centre: [0, 0, 0],
    radius: Math.max(...faces.flat().map(length)),
  };
}

const mixColors = (p: number, q: number) =>
  [16, 8, 0].reduce(
    (sum, at) => sum + (Math.round((((p >> at) & 255) + 3 * ((q >> at) & 255)) / 4) << at),
    0,
  );

/** The smallest box that repeats to the same crystal. */
export function primitiveCell({ crystal }: CrystalObject): Cell {
  return primitiveOf(crystal.cell, centringSteps(crystal.operations));
}

export function primitiveVectors(cell: Cell, steps: readonly Vec3[]): [Vec3, Vec3, Vec3] {
  const target = cell.volume / Math.max(1, steps.length);
  // Short ways from one lattice point to another, of which three make the box.
  const short: Vec3[] = [];
  for (const step of steps.length > 0 ? steps : [[0, 0, 0] as Vec3])
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const v = cell.toCartesian(add(step, [i, j, k]));
          if (length(v) > 1e-3) short.push(v);
        }
  short.sort((p, q) => length(p) - length(q) || q[0] + q[1] + q[2] - (p[0] + p[1] + p[2]));
  let best: { all: [Vec3, Vec3, Vec3]; score: number } | null = null;
  const few = short.slice(0, 26);
  for (let i = 0; i < few.length; i++)
    for (let j = i + 1; j < few.length; j++)
      for (let k = j + 1; k < few.length; k++) {
        const [u, v, w] = [few[i]!, few[j]!, few[k]!];
        const volume =
          u[0] * (v[1] * w[2] - v[2] * w[1]) -
          u[1] * (v[0] * w[2] - v[2] * w[0]) +
          u[2] * (v[0] * w[1] - v[1] * w[0]);
        if (Math.abs(Math.abs(volume) - target) > 1e-3 * target) continue;
        // The one that lies inside of the usual cell looks best next to it.
        const corners = CORNERS.map((c) =>
          add(add(scale(u, c[0]), scale(v, c[1])), scale(w, c[2])),
        );
        const outside = corners.reduce(
          (sum, p) =>
            sum +
            cell
              .toFractional(p)
              .reduce((all, x) => all + Math.max(0, -x - 1e-6) + Math.max(0, x - 1 - 1e-6), 0),
          0,
        );
        const score = outside * 10 + length(u) + length(v) + length(w);
        if (!best || score < best.score - 1e-6)
          best = { all: volume > 0 ? [u, v, w] : [v, u, w], score };
      }
  return best?.all ?? [...cell.vectors];
}

function primitiveOf(cell: Cell, steps: readonly Vec3[]): Cell {
  const [u, v, w] = primitiveVectors(cell, steps);
  const box = Object.create(Cell.prototype) as Cell;
  // The same way round as the crystal, which a cell made from lengths and angles wouldn't be.
  return Object.assign(box, {
    parameters: cell.parameters,
    vectors: [u, v, w],
    volume: cell.volume / Math.max(1, steps.length),
    reciprocal: cell.reciprocal,
  });
}

function addPlanes(
  object: CrystalObject,
  patches: Patch[],
  rods: Rod[],
  tips: Tip[],
  labels: SceneLabel[],
): void {
  const { crystal, view } = object;
  const { cell } = crystal;
  view.planes.forEach(({ hkl, step, family }, i) => {
    const color = i % 2 === 0 ? PLANE : SECOND_PLANE;
    const steps = family ? stepsThrough(hkl, view.repeat) : [step];
    for (const at of steps) {
      const corners = sortCorners(
        cutBlock(hkl, at, [0, 0, 0], view.repeat).map((p) => cell.toCartesian(p)),
        normalOf(cell, hkl),
      );
      if (corners.length < 3) continue;
      patches.push({ corners, color, alpha: family ? 0.26 : 0.38 });
      corners.forEach((from, k) =>
        rods.push({
          key: `plane ${hkl.join()} ${at} ${k}`,
          from,
          to: corners[(k + 1) % corners.length]!,
          radius: 0.02,
          color,
        }),
      );
    }
    if (family || view.repeat.some((n) => n > 1)) return;
    // Where it meets the axes is where its numbers come from.
    hkl.forEach((n, axis) => {
      if (n === 0) return;
      const at = step / n;
      if (at <= 0 || at > 1 + 1e-9) return;
      const place = [0, 1, 2].map((k) => (k === axis ? at : 0)) as unknown as Vec3;
      labels.push({
        position: cell.toCartesian(place),
        text: fraction(at),
        radius: 0.6,
        kind: 'label-intercept',
      });
    });
  });
  view.directions.forEach((uvw) => {
    const vector = cell.toCartesian(uvw);
    const reach = Math.max(...uvw.map(Math.abs), 1);
    const from = cell.toCartesian(uvw.map((n) => (n < 0 ? 1 : 0)) as unknown as Vec3);
    const to = add(from, scale(vector, 1 / reach));
    const axis = normalize(vector);
    const neck = subtract(to, scale(axis, 0.55));
    rods.push({ key: `direction ${uvw.join()}`, from, to: neck, radius: 0.06, color: DIRECTION });
    tips.push({ from: neck, to, radius: 0.17, color: DIRECTION });
    labels.push({
      position: add(to, scale(axis, 0.35)),
      text: formatIndices(uvw, '[]'),
      radius: 0.5,
      kind: 'label-direction',
    });
  });
}

/** The planes of a set that go through a block of cells. */
export function stepsThrough(hkl: Indices, repeat: Vec3): number[] {
  const ends = CORNERS.map((corner) =>
    hkl.reduce((sum, n, i) => sum + n * corner[i]! * repeat[i]!, 0),
  );
  const [low, high] = [Math.min(...ends), Math.max(...ends)];
  return Array.from({ length: high - low + 1 }, (_, i) => low + i);
}

export function fraction(x: number): string {
  for (let d = 1; d <= 12; d++) {
    const n = x * d;
    if (Math.abs(n - Math.round(n)) < 1e-6)
      return d === 1 ? `${Math.round(n)}` : `${Math.round(n)}/${d}`;
  }
  return x.toFixed(2);
}

function addHoles(
  object: CrystalObject,
  places: readonly Place[],
  balls: Ball[],
  patches: Patch[],
  rods: Rod[],
): void {
  const { crystal, view } = object;
  if (view.holes.length === 0) return;
  const packing = mainPacking(crystal);
  if (!packing) return;
  const { cell } = crystal;
  const [n, m, l] = view.repeat;
  // With one cell all solids can be seen at once; with many, dots are enough.
  const solid = n * m * l === 1;
  for (const hole of holesOf(crystal, packing.element)) {
    if (!view.holes.includes(hole.kind)) continue;
    const color = HOLES[hole.kind];
    const centre = cell.toCartesian(hole.position);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        for (let k = 0; k < l; k++) {
          const by = cell.toCartesian([i, j, k]);
          const position = add(centre, by);
          const key = `hole ${hole.kind} ${hole.position.map((x) => x.toFixed(3)).join()} ${i},${j},${k}`;
          balls.push({ key, position, radius: 0.16, color });
          if (!solid) continue;
          // The corners may be around a copy of the hole in another cell.
          const own = middle(hole.corners.map((p) => cell.toCartesian(p)));
          const corners = hole.corners.map((p) =>
            add(subtract(cell.toCartesian(p), own), position),
          );
          if (
            corners.some((corner) => !places.some((one) => distance(one.position, corner) < 0.35))
          )
            continue;
          addPolyhedron(patches, rods, corners, color, 0.16, key);
        }
  }
}

/** Gaps where atoms are missing, and atoms that are between the others. */
function addDefects(
  { crystal, view }: CrystalObject,
  balls: Ball[],
  sizeOf: (site: Site) => number,
): void {
  for (const key of view.defects.missing) {
    const place = placeFromKey(crystal, key);
    if (!place || place.fraction.some((x, i) => x < -0.01 || x > view.repeat[i]! + 0.01)) continue;
    balls.push({
      key: `gap ${key}`,
      position: place.position,
      radius: sizeOf(place.atom.site),
      color: 0xffffff,
      alpha: 0.32,
    });
  }
  view.defects.added.forEach(({ element, fraction }, i) =>
    balls.push({
      key: `added ${i}`,
      position: crystal.cell.toCartesian(fraction),
      radius: (view.style === 'space-filling' ? 1 : 0.45) * elementOf(element).covalent,
      color: view.colors[element] ?? elementColor(element),
    }),
  );
}

/** How far an axis sticks out of the cell, so that no atom hides its sign. In ångströms. */
const BEYOND = 1.1;

/** Axes with the sign for their kind at both ends, mirrors as sheets, and centres as dots. */
function addSymmetry(
  { crystal, view }: CrystalObject,
  balls: Ball[],
  patches: Patch[],
  rods: Rod[],
): void {
  if (view.symmetry.length === 0) return;
  const { cell } = crystal;
  const drawn = view.symmetry.map((kind) => drawnElements(crystal, kind));
  const [axes, mirrors, centres] = [
    drawn.flatMap((one) => one.axes),
    drawn.flatMap((one) => one.mirrors),
    drawn.flatMap((one) => one.centres),
  ];
  axes.forEach(({ order, screw, inverts, from: p, to: q }, i) => {
    const color = SYMMETRY[order as 2 | 3 | 4 | 6];
    const [from, to] = [cell.toCartesian(p), cell.toCartesian(q)];
    const axis = normalize(subtract(to, from));
    rods.push({
      key: `axis ${i}`,
      from: subtract(from, scale(axis, BEYOND)),
      to: add(to, scale(axis, BEYOND)),
      radius: 0.03,
      color,
      ...(screw || inverts ? { dashes: Math.round(distance(from, to) * (screw ? 2.5 : 1)) } : {}),
    });
    const u = normalize(cross(axis, Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    const v = cross(axis, u);
    // Two is a narrow lens, and the others have as many corners as turns.
    const outline = order === 2 ? 12 : order;
    for (const end of [subtract(from, scale(axis, BEYOND)), add(to, scale(axis, BEYOND))])
      patches.push({
        corners: Array.from({ length: outline }, (_, n) => {
          const angle = (2 * Math.PI * (n + 0.5)) / outline;
          const width = order === 2 ? 0.1 : 0.26;
          return add(end, add(scale(u, 0.26 * Math.sin(angle)), scale(v, width * Math.cos(angle))));
        }),
        color,
        alpha: 0.95,
      });
  });
  mirrors.forEach(({ hkl, step, glide }, i) => {
    const color = glide ? SYMMETRY.glide : SYMMETRY.mirror;
    const corners = sortCorners(
      cutBlock(hkl, step, [0, 0, 0], [1, 1, 1]).map((p) => cell.toCartesian(p)),
      normalOf(cell, hkl),
    );
    if (corners.length < 3) return;
    // The more sheets there are, the clearer each has to be.
    patches.push({ corners, color, alpha: Math.max(0.05, Math.min(0.16, 0.5 / mirrors.length)) });
    corners.forEach((from, k) =>
      rods.push({
        key: `mirror ${i} ${k}`,
        from,
        to: corners[(k + 1) % corners.length]!,
        radius: 0.018,
        color,
        ...(glide ? { dashes: 8 } : {}),
      }),
    );
  });

  centres.forEach((at, i) =>
    balls.push({
      key: `centre ${i}`,
      position: cell.toCartesian(at),
      radius: 0.13,
      color: SYMMETRY.centre,
    }),
  );
}

function addMeasurements(
  { crystal, view }: CrystalObject,
  rods: Rod[],
  labels: SceneLabel[],
): void {
  view.measurements.forEach((keys, i) => {
    const points = keys.flatMap(
      (key) => placeFromKey(crystal, key)?.position ?? [],
    ) as unknown as Vec3[];
    if (points.length !== keys.length) return;
    points.slice(1).forEach((to, k) =>
      rods.push({
        key: `measure ${i} ${k}`,
        from: points[k]!,
        to,
        radius: 0.035,
        color: MEASURE,
        dashes: Math.max(3, Math.round(distance(points[k]!, to) * 4)),
      }),
    );
    const { text } = measure(points);
    const at = points.length === 2 ? middle(points) : points[1]!;
    labels.push({ position: at, text, radius: 1.2, kind: 'label-measure' });
  });
}

/** The distance between two places, or the angle at the second of three. */
export function measure(points: readonly Vec3[]): { value: number; text: string } {
  if (points.length === 2) {
    const value = distance(points[0]!, points[1]!);
    return { value, text: `${value.toFixed(2)} Å` };
  }
  const [p, q] = [subtract(points[0]!, points[1]!), subtract(points[2]!, points[1]!)];
  const value =
    (Math.acos(Math.max(-1, Math.min(1, dot(normalize(p), normalize(q))))) * 180) / Math.PI;
  return { value, text: `${value.toFixed(1)}°` };
}
