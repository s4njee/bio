import {
  add,
  type Atom,
  COMMON_CHARGES,
  type Crystal,
  distance,
  dot,
  elementOf,
  ionicRadius,
  isNonmetal,
  type Limits,
  METALLIC,
  type Neighbour,
  Neighbourhood,
  shakingOf,
  type Site,
  spacing,
  touchingRadius,
  VAN_DER_WAALS,
  type Vec3,
} from '../crystal';
import {
  type CrystalObject,
  NO_DEFECTS,
  type ObjectView,
  type Radii,
  type Style,
  STYLES,
} from './types';

/** An atom somewhere in the crystal, and not only in the first cell. */
export interface Place {
  /** `3@0:1:0` is atom 3, one cell along b. */
  readonly key: string;
  readonly atom: Atom;
  readonly shift: Vec3;
  /** In cells. */
  readonly fraction: Vec3;
  /** In ångströms. */
  readonly position: Vec3;
  /** Whether it is only there to finish a molecule or a polyhedron. */
  readonly extra: boolean;
}

export const keyOf = (atom: Atom, shift: Vec3): string => `${atom.index}@${shift.join(':')}`;

export function placeOf(crystal: Crystal, atom: Atom, shift: Vec3, extra = false): Place {
  const fraction = add(atom.position, shift);
  return {
    key: keyOf(atom, shift),
    atom,
    shift,
    fraction,
    position: crystal.cell.toCartesian(fraction),
    extra,
  };
}

export function placeFromKey(crystal: Crystal, key: string): Place | null {
  const [, index, ...cells] = /^(\d+)@(-?\d+):(-?\d+):(-?\d+)$/.exec(key) ?? [];
  const atom = crystal.atoms[Number(index)];
  return atom && cells.length === 3
    ? placeOf(crystal, atom, cells.map(Number) as unknown as Vec3)
    : null;
}

/** An atom with another element in its place. The rest of the crystal stays as it is. */
function swapped(place: Place, element: string): Place {
  const { site } = place.atom;
  const likely = COMMON_CHARGES[element] ?? [];
  const charge =
    site.charge === null
      ? null
      : (likely.find((one) => one === site.charge) ??
        likely.find((one) => one * site.charge! > 0) ??
        likely[0] ??
        null);
  return {
    ...place,
    atom: {
      ...place.atom,
      site: {
        ...site,
        element,
        charge,
        label: element,
        occupancy: 1,
        occupants: [{ element, occupancy: 1, charge }],
      },
    },
  };
}

/** The atom at a place as it is in this structure, or null if it is missing. */
export function placeIn({ crystal, view }: CrystalObject, key: string): Place | null {
  const place = placeFromKey(crystal, key);
  if (!place || view.defects.missing.includes(key)) return null;
  const element = view.defects.swapped[key];
  return element ? swapped(place, element) : place;
}

const neighbourhoods = new WeakMap<Crystal, Map<string, Neighbourhood>>();

/** The neighbours in a crystal, worked out once for each choice of limits. */
export function neighbourhoodOf(crystal: Crystal, limits: Limits): Neighbourhood {
  const key = JSON.stringify(limits);
  let known = neighbourhoods.get(crystal);
  if (!known) neighbourhoods.set(crystal, (known = new Map()));
  let one = known.get(key);
  if (!one) known.set(key, (one = new Neighbourhood(crystal, limits)));
  return one;
}

export const neighboursOf = ({ crystal, view }: CrystalObject, atom: Atom): readonly Neighbour[] =>
  neighbourhoodOf(crystal, view.limits).of(atom);

const touching = new WeakMap<Crystal, number>();

/** How large an atom is, in ångströms. */
export function radiusOf(object: CrystalObject, site: Site, radii: Radii): number {
  const { crystal } = object;
  const { element, charge } = site;
  if (radii === 'vdw') return VAN_DER_WAALS[element] ?? 2;
  if (radii === 'ionic' && charge) {
    const atom = crystal.atoms.find((one) => one.site.index === site.index)!;
    const radius = ionicRadius(element, charge, neighboursOf(object, atom).length);
    // A bare proton has no size to speak of, but has to be seen.
    if (radius !== null) return Math.max(0.2, radius);
  }
  if (crystal.sites.every((one) => one.element === element)) {
    let radius = touching.get(crystal);
    if (!radius) touching.set(crystal, (radius = touchingRadius(crystal)));
    return radius;
  }
  return isNonmetal(element)
    ? elementOf(element).covalent
    : (METALLIC[element] ?? elementOf(element).covalent);
}

/** Bonds within a group of nonmetals, such as a molecule or a carbonate ion. */
const isWithinGroup = (atom: Atom, other: Neighbour) =>
  isNonmetal(atom.site.element) &&
  isNonmetal(other.atom.site.element) &&
  other.distance <=
    1.2 * (elementOf(atom.site.element).covalent + elementOf(other.atom.site.element).covalent);

const groups = new WeakMap<Neighbourhood, Map<number, readonly { atom: Atom; shift: Vec3 }[]>>();
const LARGEST_GROUP = 120;

/** The molecule that an atom is part of, from that atom, or only itself in a net without an end. */
function groupOf(hood: Neighbourhood, start: Atom) {
  let known = groups.get(hood);
  if (!known) groups.set(hood, (known = new Map()));
  const found = known.get(start.index);
  if (found) return found;
  const origin: Vec3 = [0, 0, 0];
  let members: { atom: Atom; shift: Vec3 }[] = [{ atom: start, shift: origin }];
  const seen = new Map<number, string>([[start.index, origin.join()]]);
  for (let i = 0; i < members.length; i++) {
    const { atom, shift } = members[i]!;
    let endless = members.length > LARGEST_GROUP;
    for (const neighbour of hood.of(atom)) {
      if (!isWithinGroup(atom, neighbour)) continue;
      const at = add(shift, neighbour.shift);
      const before = seen.get(neighbour.atom.index);
      if (before === at.join()) continue;
      // The same atom in another cell: this goes on forever.
      if (before !== undefined) endless = true;
      seen.set(neighbour.atom.index, at.join());
      members.push({ atom: neighbour.atom, shift: at });
    }
    if (endless) {
      members = [{ atom: start, shift: origin }];
      break;
    }
  }
  known.set(start.index, members);
  return members;
}

/** Atoms this near to a side of the block are on it, in cells. */
const ON_SIDE = 0.01;
/** More than this many atoms would only slow down the picture. */
export const MOST_ATOMS = 60_000;

/** All atoms to show, without those that are hidden. */
export function placesOf(object: CrystalObject): Place[] {
  const { crystal, view } = object;
  if (view.unique) {
    return crystal.sites.map((site) => {
      const atom = crystal.atoms.find((one) => one.site === site)!;
      return placeOf(crystal, atom, [0, 0, 0]);
    });
  }
  const places = new Map<string, Place>();
  const put = (atom: Atom, shift: Vec3, extra = false) => {
    const key = keyOf(atom, shift);
    if (!places.has(key)) places.set(key, placeOf(crystal, atom, shift, extra));
  };
  if (view.cut?.kind === 'sphere') addSphere(object, view.cut, put);
  else addBlock(crystal, view, put);

  if (view.complete && !view.trim && view.cut?.kind !== 'slice') {
    const hood = neighbourhoodOf(crystal, view.limits);
    const block = [...places.values()];
    for (const { atom, shift } of block) {
      for (const one of groupOf(hood, atom)) put(one.atom, add(one.shift, shift), true);
    }
    for (const { atom, shift } of block) {
      if (!view.polyhedra.includes(atom.site.element)) continue;
      for (const one of hood.of(atom)) put(one.atom, add(one.shift, shift), true);
    }
  }
  if (view.defects !== NO_DEFECTS) {
    for (const key of view.defects.missing) places.delete(key);
    for (const [key, element] of Object.entries(view.defects.swapped)) {
      const place = places.get(key);
      if (place) places.set(key, swapped(place, element));
    }
  }
  const hidden = new Set(view.hidden);
  return [...places.values()].filter(
    ({ atom: { site } }) => !hidden.has(site.element) && !hidden.has(site.label),
  );
}

type Put = (atom: Atom, shift: Vec3) => void;

function addBlock(crystal: Crystal, view: ObjectView, put: Put): void {
  const { repeat, boundary, cut } = view;
  const last = boundary ? 1 : 0;
  for (const atom of crystal.atoms) {
    const [x, y, z] = atom.position;
    // An atom just below the far side is on it, and so also on the near one.
    const [i0, j0, k0] = atom.position.map((n) =>
      boundary && n > 1 - ON_SIDE ? -1 : 0,
    ) as unknown as Vec3;
    for (let i = i0; i < repeat[0] + last; i++) {
      if (x + i > repeat[0] + ON_SIDE) break;
      for (let j = j0; j < repeat[1] + last; j++) {
        if (y + j > repeat[1] + ON_SIDE) break;
        for (let k = k0; k < repeat[2] + last; k++) {
          if (z + k > repeat[2] + ON_SIDE) break;
          if (cut && cut.kind !== 'sphere' && !isInCut(crystal, cut, [x + i, y + j, z + k]))
            continue;
          put(atom, [i, j, k]);
        }
      }
    }
  }
}

function isInCut(
  crystal: Crystal,
  cut: Exclude<ObjectView['cut'], null | { kind: 'sphere' }>,
  place: Vec3,
): boolean {
  const step = dot(cut.hkl, place);
  if (cut.kind === 'slab') return step >= cut.from - ON_SIDE && step <= cut.to + ON_SIDE;
  // Atoms belong to a slice when their middle is on it, give or take a tenth of an ångström.
  return Math.abs(step - cut.step) * spacing(crystal.cell, cut.hkl) < 0.1;
}

function addSphere(
  { crystal }: CrystalObject,
  cut: { atom: string; radius: number },
  put: Put,
): void {
  const centre = placeFromKey(crystal, cut.atom);
  if (!centre) return;
  const [u, v, w] = crystal.cell.reach(cut.radius);
  for (const atom of crystal.atoms) {
    const near = atom.position.map((x, i) => Math.round(centre.fraction[i]! - x));
    for (let i = near[0]! - u; i <= near[0]! + u; i++)
      for (let j = near[1]! - v; j <= near[1]! + v; j++)
        for (let k = near[2]! - w; k <= near[2]! + w; k++) {
          const shift: Vec3 = [i, j, k];
          const at = crystal.cell.toCartesian(add(atom.position, shift));
          if (distance(at, centre.position) <= cut.radius + 1e-3) put(atom, shift);
        }
  }
}

/** The part of an atom that belongs to one cell: 1/8 at a corner, 1/4 on an edge, 1/2 on a face. */
export function shareOf({ fraction }: Place, repeat: Vec3 = [1, 1, 1]): number {
  return fraction.reduce(
    (share, x, i) =>
      Math.abs(x) < ON_SIDE || Math.abs(x - repeat[i]!) < ON_SIDE ? share / 2 : share,
    1,
  );
}

/** The ways to draw the atoms of a structure. Not all files say how the atoms shake. */
export const stylesOf = ({ crystal }: CrystalObject): readonly Style[] =>
  crystal.atoms.some((atom) => shakingOf(crystal, atom))
    ? STYLES
    : STYLES.filter((style) => style !== 'ellipsoids');

export const STYLE_NAMES: Readonly<Record<Style, string>> = {
  'ball-and-stick': 'Balls',
  'space-filling': 'Full size',
  wireframe: 'Wires',
  ellipsoids: 'Shaking',
};
