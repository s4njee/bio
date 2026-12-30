import { add, cross, distance, dot, length, middle, normalize, subtract, type Vec3 } from './cell';
import type { Atom, Crystal } from './crystal';
import { crystalFromAtoms, type PlacedAtom } from './find-symmetry';
import { within } from './neighbours';
import { normalOf } from './planes';
import { wrapAll } from './symmetry';

export type Letter = 'A' | 'B' | 'C';

/** Atoms packed as closely as equal spheres can be, in flat layers. */
export interface ClosePacking {
  readonly element: string;
  /** From one sphere to the next, in ångströms. */
  readonly touching: number;
  /** The planes that the layers lie in. */
  readonly hkl: Vec3;
  /** Between layers, in ångströms. */
  readonly spacing: number;
  /** The layers until they repeat, such as ABC. */
  readonly sequence: string;
  readonly kind: 'cubic' | 'hexagonal' | 'mixed';
  /** Which layer a place in the crystal belongs to, and where that layer sits over the first. */
  layerAt(position: Vec3): { readonly index: number; readonly letter: Letter };
}

const candidates: readonly Vec3[] = [
  [0, 0, 1],
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [-1, 1, 1],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [1, 0, 1],
  [0, 1, 1],
];

const isOf = (element: string) => (atom: Atom) => atom.site.element === element;

/** The twelve that touch each atom, or null if these atoms aren't packed closely. */
function touchingOf(crystal: Crystal, element: string) {
  const atoms = crystal.atoms.filter(isOf(element));
  if (atoms.length === 0) return null;
  const volume = crystal.cell.volume / atoms.length;
  // The distance in a perfect packing that is as dense.
  const ideal = Math.cbrt(volume * Math.SQRT2);
  const shells = new Map<number, readonly { at: Vec3; atom: Atom; shift: Vec3 }[]>();
  let sum = 0;
  for (const atom of atoms) {
    const near = within(crystal, atom.position, 1.45 * ideal, isOf(element));
    const twelve = near.slice(0, 12);
    if (twelve.length < 12) return null;
    const mean = twelve.reduce((all, one) => all + one.distance, 0) / 12;
    if (twelve[0]!.distance < 0.8 * mean || twelve[11]!.distance > 1.2 * mean) return null;
    if (near[12] && near[12].distance < 1.05 * twelve[11]!.distance) return null;
    sum += mean;
    shells.set(
      atom.index,
      twelve.map(({ atom: other, shift }) => ({
        at: add(other.position, shift),
        atom: other,
        shift,
      })),
    );
  }
  return { atoms, shells, touching: sum / atoms.length };
}

/** The close packing that atoms of an element make, or null if they don't. */
export function closePacking(crystal: Crystal, element: string): ClosePacking | null {
  const packed = touchingOf(crystal, element);
  if (!packed) return null;
  const { cell } = crystal;
  const { atoms, shells, touching } = packed;
  const cart = (p: Vec3) => cell.toCartesian(p);
  for (const hkl of candidates) {
    const normal = normalize(normalOf(cell, hkl));
    const height = (p: Vec3) => dot(cart(p), normal);
    const flat = 0.18 * touching;
    const isLayered = atoms.every((atom) => {
      const own = height(atom.position);
      const level = shells.get(atom.index)!.map(({ at }) => height(at) - own);
      const count = (test: (h: number) => boolean) => level.filter(test).length;
      return count((h) => Math.abs(h) < flat) === 6 && count((h) => h > flat) === 3;
    });
    if (!isLayered) continue;

    // Measure from the lowest atom, along two neighbours in its layer that are 60° apart.
    const origin = atoms.reduce((low, atom) =>
      height(atom.position) < height(low.position) - 1e-6 ? atom : low,
    );
    const base = height(origin.position);
    const ring = shells
      .get(origin.index)!
      .filter(({ at }) => Math.abs(height(at) - base) < flat)
      .map(({ at }) => {
        const step = subtract(cart(at), cart(origin.position));
        return subtract(step, normal.map((n) => n * dot(step, normal)) as unknown as Vec3);
      });
    const u = ring[0]!;
    const v = ring.find((one) => {
      const cos = dot(one, u) / (length(one) * length(u));
      return cos > 0.3 && cos < 0.7 && dot(cross(u, one), normal) > 0;
    });
    if (!v) continue;
    const [uu, uv, vv] = [dot(u, u), dot(u, v), dot(v, v)];
    const above = shells
      .get(origin.index)!
      .map(({ at }) => height(at) - base)
      .filter((h) => h > flat);
    const gap = above.reduce((sum, h) => sum + h, 0) / above.length;

    /** 0, 1 or 2 thirds of the way across the diamond that u and v span. */
    const third = (position: Vec3): number => {
      const d = subtract(cart(position), cart(origin.position));
      const [du, dv] = [dot(d, u), dot(d, v)];
      const s = (du * vv - dv * uv) / (uu * vv - uv * uv);
      return ((Math.round(3 * s) % 3) + 3) % 3;
    };
    const indexOf = (position: Vec3) => Math.round((height(position) - base) / gap);

    // Letters go by the layers: the first is A, and the next one is B.
    const thirds = new Map<number, number>();
    for (const atom of atoms)
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++)
          for (let k = -3; k <= 3; k++) {
            const at = add(atom.position, [i, j, k]);
            const index = indexOf(at);
            if (index >= 0 && index < 13 && !thirds.has(index)) thirds.set(index, third(at));
          }
    const second = thirds.get(1);
    if (second === undefined) continue;
    const letterOf = (t: number): Letter => (t === thirds.get(0) ? 'A' : t === second ? 'B' : 'C');
    const letters: Letter[] = [];
    for (let i = 0; thirds.has(i); i++) letters.push(letterOf(thirds.get(i)!));
    return {
      element,
      touching,
      hkl,
      spacing: gap,
      sequence: repeatOf(letters),
      kind: kindOf(repeatOf(letters)),
      layerAt: (position) => ({ index: indexOf(position), letter: letterOf(third(position)) }),
    };
  }
  return null;
}

function repeatOf(letters: readonly Letter[]): string {
  for (let n = 1; n <= letters.length / 2; n++) {
    if (letters.every((letter, i) => letter === letters[i % n]))
      return letters.slice(0, n).join('');
  }
  return letters.join('');
}

/** Hexagonal where the layers on both sides of each are over each other, cubic where they aren't. */
export function kindOf(sequence: string): 'cubic' | 'hexagonal' | 'mixed' {
  const n = sequence.length;
  const same = [...sequence].map((_, i) => sequence[(i + n - 1) % n] === sequence[(i + 1) % n]);
  return same.every(Boolean) ? 'hexagonal' : same.some(Boolean) ? 'mixed' : 'cubic';
}

/** The packing to show for a crystal: that of its anions if they make one, else of others. */
export function mainPacking(crystal: Crystal): ClosePacking | null {
  const charge = (element: string) =>
    crystal.sites.find((site) => site.element === element)?.charge ?? 0;
  const elements = [...new Set(crystal.sites.map(({ element }) => element))].sort(
    (p, q) => charge(p) - charge(q),
  );
  for (const element of elements) {
    const found = closePacking(crystal, element);
    if (found) return found;
  }
  return null;
}

export interface Hole {
  readonly kind: 'tetrahedral' | 'octahedral';
  /** In fractions of the cell. */
  readonly position: Vec3;
  /** The spheres around it, in fractions; some are in the next cells. */
  readonly corners: readonly Vec3[];
  /** What is in it, or null if it is empty. */
  readonly filledBy: string | null;
}

/** The gaps between close-packed spheres: those among four of them, and those among six. */
export function holesOf(crystal: Crystal, element: string): Hole[] {
  const packed = touchingOf(crystal, element);
  if (!packed) return [];
  const { cell } = crystal;
  const { atoms, shells, touching } = packed;
  const holes: Hole[] = [];
  const near = (p: Vec3, q: Vec3) => distance(cell.toCartesian(p), cell.toCartesian(q));
  const isTouching = (p: Vec3, q: Vec3) => near(p, q) < 1.21 * touching && near(p, q) > 0.1;

  const keep = (kind: Hole['kind'], corners: readonly Vec3[]) => {
    const position = wrapAll(middle(corners));
    const known = holes.some(
      (hole) => hole.kind === kind && cell.distance(hole.position, position) < 0.2 * touching,
    );
    if (known) return;
    const inside = crystal.atoms.find(
      (atom) =>
        atom.site.element !== element && cell.distance(atom.position, position) < 0.27 * touching,
    );
    holes.push({ kind, position, corners, filledBy: inside?.site.element ?? null });
  };

  for (const atom of atoms) {
    const shell = shells.get(atom.index)!;
    for (let i = 0; i < 12; i++)
      for (let j = i + 1; j < 12; j++) {
        const [p, q] = [shell[i]!.at, shell[j]!.at];
        if (!isTouching(p, q)) continue;
        for (let k = j + 1; k < 12; k++) {
          const r = shell[k]!.at;
          if (isTouching(p, r) && isTouching(q, r)) keep('tetrahedral', [atom.position, p, q, r]);
        }
      }
    // Across an octahedral hole is an atom √2 times as far, and four touch both.
    const far = within(crystal, atom.position, 1.62 * touching, isOf(element));
    for (const { atom: other, shift, distance: d } of far) {
      if (d < 1.24 * touching) continue;
      const across = add(other.position, shift);
      const both = shell.map(({ at }) => at).filter((at) => isTouching(at, across));
      if (both.length === 4) keep('octahedral', [atom.position, across, ...both]);
    }
  }
  return holes;
}

/** How much of the space the atoms fill, if they are spheres of these radii. */
export function packingEfficiency(crystal: Crystal, radius: (atom: Atom) => number): number {
  const filled = crystal.atoms.reduce(
    (sum, atom) => sum + (4 / 3) * Math.PI * radius(atom) ** 3 * atom.site.occupancy,
    0,
  );
  return filled / crystal.cell.volume;
}

/** Half the shortest distance between two atoms, so that the nearest ones just touch. */
export function touchingRadius(crystal: Crystal): number {
  let nearest = Infinity;
  for (const site of crystal.sites) {
    const atom = crystal.atoms.find((one) => one.site === site)!;
    for (let radius = 3; radius < 13 && nearest === Infinity; radius += 3) {
      nearest = Math.min(nearest, within(crystal, atom.position, radius)[0]?.distance ?? Infinity);
    }
    nearest = Math.min(nearest, within(crystal, atom.position, 4)[0]?.distance ?? Infinity);
  }
  return nearest / 2;
}

// ── Building by hand ───────────────────────────────────────────────────────

export type Filling =
  | 'none'
  | 'octahedral'
  /** Every second layer of octahedral holes. */
  | 'octahedral-half'
  | 'tetrahedral'
  /** Those that point the same way. */
  | 'tetrahedral-half';

export interface Stack {
  /** One letter for each layer, from the bottom, none the same as the one before. */
  readonly layers: string;
  readonly filling: Filling;
}

const SIDEWAYS: Readonly<Record<Letter, readonly [number, number]>> = {
  A: [0, 0],
  B: [1 / 3, 2 / 3],
  C: [2 / 3, 1 / 3],
};

export class StackError extends Error {}

/** What is wrong with a stack of layers, or null if spheres can lie like that. */
export function stackMistake(layers: string): string | null {
  if (!/^[ABC]+$/.test(layers)) return 'Layers are called A, B and C.';
  const at = [...layers].findIndex((letter, i) => i > 0 && letter === layers[i - 1]);
  if (at > 0) {
    return `Layer ${at + 1} can’t be ${layers[at]} again: its spheres would sit on top of those below, and not in the dips.`;
  }
  return layers.length > 12 ? 'Twelve layers are the most that can be stacked.' : null;
}

/** Whether the top layer fits under the bottom one, so that the stack can go on forever. */
export const repeats = (layers: string): boolean =>
  layers.length > 1 && layers[0] !== layers.at(-1);

/** The crystal that repeats a stack of layers. Spheres are `size` ångströms across. */
export function stackCrystal(
  { layers, filling }: Stack,
  spheres = 'Cu',
  small = 'Na',
  size = 2.56,
): Crystal {
  const mistake = stackMistake(layers);
  if (mistake) throw new StackError(mistake);
  const n = layers.length;
  const up = Math.sqrt(2 / 3) * size;
  const atoms: PlacedAtom[] = [];
  const put = (element: string, letter: Letter, z: number) =>
    atoms.push({ element, position: [...SIDEWAYS[letter], z / n] });
  for (let i = 0; i < n; i++) {
    const letter = layers[i] as Letter;
    const next = layers[(i + 1) % n] as Letter;
    put(spheres, letter, i);
    // Nothing fits between the last layer and the first if they are over each other.
    if (letter === next) continue;
    const third = ([...'ABC'] as Letter[]).find((one) => one !== letter && one !== next)!;
    if (filling === 'octahedral' || (filling === 'octahedral-half' && i % 2 === 0)) {
      put(small, third, i + 0.5);
    }
    if (filling === 'tetrahedral' || filling === 'tetrahedral-half') put(small, letter, i + 0.75);
    if (filling === 'tetrahedral') put(small, next, i + 0.25);
  }
  const cell = { a: size, b: size, c: n * up, alpha: 90, beta: 90, gamma: 120 };
  return crystalFromAtoms(`${layers} stack`, cell, atoms);
}

/** For each layer of a stack without end: h if the ones on both sides are over each other, else c. */
export function layerKinds(layers: string): string {
  const n = layers.length;
  return [...layers]
    .map((_, i) => (layers[(i + n - 1) % n] === layers[(i + 1) % n] ? 'h' : 'c'))
    .join('');
}

/** The shortest part that makes the whole when it is repeated, begun where it is first by name. */
function shortestPart(text: string): string {
  const n = text.length;
  const size =
    Array.from({ length: n }, (_, i) => i + 1).find(
      (one) => n % one === 0 && text === text.slice(0, one).repeat(n / one),
    ) ?? n;
  const part = text.slice(0, size);
  return Array.from({ length: size }, (_, i) => part.slice(i) + part.slice(0, i)).sort()[0]!;
}

export interface Fault {
  /** Left out: a layer is missing in cubic packing. Turned: the order goes backwards from there on. */
  readonly kind: 'left-out' | 'turned' | 'other';
  /** Which layers are out of order. */
  readonly at: readonly number[];
}

/** Where a stack breaks its own order, or null if it has one order from end to end. */
export function faultIn(layers: string): Fault | null {
  if (!repeats(layers)) return null;
  const kinds = layerKinds(layers);
  const cubic = [...kinds].filter((kind) => kind === 'c').length;
  // Long orders repeat too, and a fault is something that happens once.
  const part = shortestPart(kinds);
  if (NAMED_ORDERS[part]) return null;
  // But a twin turns back again at the end, and both of its turns can be as far from each other.
  if (part.length < kinds.length && !/^c{4,}h$/.test(part)) return null;
  const rare = cubic * 2 >= kinds.length ? 'h' : 'c';
  const at = [...kinds].flatMap((kind, i) => (kind === rare ? [i] : []));
  if (at.length === 0 || at.length > 0.45 * kinds.length) return null;
  const n = kinds.length;
  const pairs = at.filter((i) => at.includes((i + 1) % n)).length;
  const kind =
    rare === 'c'
      ? 'other'
      : pairs * 2 === at.length
        ? 'left-out'
        : pairs === 0
          ? 'turned'
          : 'other';
  return { kind, at };
}

/**
 * Moves the upper half of a stack sideways into the next dips, as when a crystal is bent. Where the
 * top layer then lies over the bottom one it is left out, as the stack has to go on after it.
 */
export function slipped(layers: string): string | null {
  const half = Math.ceil(layers.length / 2);
  if (half < 2) return null;
  for (const by of [1, 2]) {
    const moved = [...layers]
      .map((letter, i) => (i < half ? letter : 'ABC'.charAt(('ABC'.indexOf(letter) + by) % 3)))
      .join('');
    if (stackMistake(moved)) continue;
    const whole = repeats(moved) ? moved : moved.slice(0, -1);
    if (whole.length > half && repeats(whole)) return whole;
  }
  return null;
}

/** Stackings with a longer order that things in the world have. */
const NAMED_ORDERS: Readonly<
  Record<string, { readonly none?: string; readonly 'tetrahedral-half'?: string }>
> = {
  ch: {
    none: 'double hexagonal packing, as in the metals lanthanum and neodymium',
    'tetrahedral-half': 'the 4H form of silicon carbide, which is used in power electronics',
  },
  cch: { 'tetrahedral-half': 'the 6H form of silicon carbide, the usual one in sandpaper' },
  chh: { none: 'the packing of the metal samarium, which only repeats after nine layers' },
};

/** The structure type that a stack is, with its name in the library if it is there. */
export function recognizeStack({
  layers,
  filling,
}: Stack): { name: string; id: string | null } | null {
  if (!repeats(layers)) return null;
  const kind = kindOf(layers);
  if (kind === 'mixed') {
    const named = NAMED_ORDERS[shortestPart(layerKinds(layers))];
    const name =
      filling === 'none' || filling === 'tetrahedral-half' ? named?.[filling] : undefined;
    return name ? { name, id: null } : null;
  }
  const cubic = kind === 'cubic';
  switch (filling) {
    case 'none':
      return cubic
        ? { name: 'cubic close packing, as in copper', id: 'copper' }
        : { name: 'hexagonal close packing, as in magnesium', id: 'magnesium' };
    case 'octahedral':
      return cubic
        ? { name: 'the rock salt structure', id: 'salt' }
        : { name: 'the nickel arsenide structure', id: 'nickeline' };
    case 'octahedral-half':
      if (layers.length % 2 === 1) return null;
      return cubic
        ? { name: 'the cadmium chloride structure', id: null }
        : { name: 'the cadmium iodide structure', id: 'cadmium-iodide' };
    case 'tetrahedral-half':
      return cubic
        ? { name: 'the zinc blende structure', id: 'zinc-blende' }
        : { name: 'the wurtzite structure', id: 'wurtzite' };
    case 'tetrahedral':
      return cubic ? { name: 'the antifluorite structure', id: 'lithium-oxide' } : null;
  }
}
