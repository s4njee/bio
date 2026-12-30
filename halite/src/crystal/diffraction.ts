import { length, type Vec3 } from './cell';
import type { Atom, Crystal } from './crystal';
import { elementOf } from './elements';
import { familyName, type Indices, normalOf } from './planes';
import { SCATTERING } from './scattering-factors';

/** The X-rays of common tubes, in ångströms. */
export const WAVELENGTHS = {
  Cu: 1.54184,
  Mo: 0.71073,
  Co: 1.79026,
  Fe: 1.93735,
  Cr: 2.291,
  Ag: 0.560885,
} as const;
export type Tube = keyof typeof WAVELENGTHS;

export interface Peak {
  /** One of the planes that make it, with positive numbers in front. */
  readonly hkl: Indices;
  /** Others that aren't its equals by symmetry but have the same spacing, such as (511) and (333). */
  readonly also: readonly Indices[];
  /** Between the planes, in ångströms. */
  readonly spacing: number;
  /** The angle between the beam and the scattered rays, 2θ, in degrees. */
  readonly angle: number;
  /** How many sets of planes add to it. */
  readonly multiplicity: number;
  /** Of the strongest peak, in percent. */
  readonly intensity: number;
}

export interface PatternOptions {
  readonly wavelength?: number;
  /** The largest 2θ, in degrees. */
  readonly to?: number;
  /** Leave out some of the atoms, to see what they do. */
  readonly keep?: (atom: Atom) => boolean;
}

/**
 * Atoms are never quite still, which blurs them a little. The usual value of B, in Å²: real
 * ones are from 0.2 for diamond to 2 for soft salts.
 */
const THERMAL = 1;
const RADIANS = Math.PI / 180;

/** The scattering of an atom, in electrons, at s = sin θ / λ. */
export function scattering(symbol: string, s2: number): number {
  const factors = SCATTERING[symbol];
  const z = elementOf(symbol).number;
  if (!factors) return z * Math.exp(-3 * s2);
  let sum = 0;
  for (let i = 0; i < 8; i += 2) sum += factors[i]! * Math.exp(-factors[i + 1]! * s2);
  return z - 41.78214 * s2 * sum;
}

/** The strength of the wave that a set of planes scatters: its real and imaginary part, squared. */
export function structureFactor(crystal: Crystal, hkl: Indices, atoms = crystal.atoms): number {
  const s2 = (length(normalOf(crystal.cell, hkl)) / 2) ** 2;
  let [re, im] = [0, 0];
  const factors = new Map<string, number>();
  for (const { site, position } of atoms) {
    let f = 0;
    for (const { element, occupancy } of site.occupants) {
      if (!factors.has(element)) factors.set(element, scattering(element, s2));
      f += occupancy * factors.get(element)!;
    }
    const phase =
      2 * Math.PI * (hkl[0] * position[0] + hkl[1] * position[1] + hkl[2] * position[2]);
    re += f * Math.cos(phase);
    im += f * Math.sin(phase);
  }
  return (re * re + im * im) * Math.exp(-2 * THERMAL * s2);
}

/** The peaks that a powder of the crystal gives, from small angles to large ones. */
export function powderPattern(crystal: Crystal, options: PatternOptions = {}): Peak[] {
  const { wavelength = WAVELENGTHS.Cu, to = 90, keep } = options;
  const { cell, operations } = crystal;
  const atoms = keep ? crystal.atoms.filter(keep) : crystal.atoms;
  const longest = (2 * Math.sin((to / 2) * RADIANS)) / wavelength;
  const { a, b, c } = cell.parameters;
  const [hs, ks, ls] = [a, b, c].map((edge) => Math.floor(longest * edge));
  const rings: { q: number; planes: Indices[]; strength: number }[] = [];
  const all: { q: number; hkl: Indices }[] = [];
  for (let h = 0; h <= hs!; h++)
    for (let k = h === 0 ? 0 : -ks!; k <= ks!; k++)
      for (let l = h === 0 && k === 0 ? 1 : -ls!; l <= ls!; l++) {
        const hkl: Vec3 = [h, k, l];
        const q = length(normalOf(cell, hkl));
        if (q <= longest) all.push({ q, hkl });
      }
  all.sort((p, q) => p.q - q.q);
  for (const { q, hkl } of all) {
    // Both sides of a plane scatter alike, and only one was counted.
    const strength = 2 * structureFactor(crystal, hkl, atoms);
    const ring = rings.at(-1);
    if (ring && q - ring.q < 1e-5) {
      ring.planes.push(hkl);
      ring.strength += strength;
    } else rings.push({ q, planes: [hkl], strength });
  }
  const peaks = rings.map(({ q, planes, strength }) => {
    const theta = Math.asin((q * wavelength) / 2);
    const polarized = (1 + Math.cos(2 * theta) ** 2) / (Math.sin(theta) ** 2 * Math.cos(theta));
    return { q, planes, theta, raw: strength * polarized };
  });
  const strongest = Math.max(...peaks.map(({ raw }) => raw), 1e-9);
  return peaks
    .filter(({ raw }) => raw > 1e-4 * strongest)
    .map(({ q, planes, theta, raw }) => {
      const names = new Map(
        planes.map((hkl) => {
          const name = familyName(hkl, operations);
          return [name.join(), name];
        }),
      );
      const [hkl, ...also] = names.values();
      return {
        hkl: hkl!,
        also,
        spacing: 1 / q,
        angle: (2 * theta) / RADIANS,
        multiplicity: 2 * planes.length,
        intensity: (100 * raw) / strongest,
      };
    });
}

export interface CurveOptions {
  readonly from?: number;
  readonly to?: number;
  readonly step?: number;
  readonly wavelength?: number;
  /** The size of the crystals in the powder, in nanometres. Small ones give broad peaks. */
  readonly size?: number;
}

/** How wide a peak is at half its height, in degrees: the instrument's part and Scherrer's. */
export function peakWidth(angle: number, wavelength: number, size: number): number {
  const theta = (angle / 2) * RADIANS;
  return 0.12 + (0.9 * wavelength) / (10 * size * Math.cos(theta)) / RADIANS;
}

/** The pattern as an instrument draws it: the peaks widened and added up. */
export function patternCurve(peaks: readonly Peak[], options: CurveOptions = {}): Float64Array {
  const { from = 10, to = 90, step = 0.05, wavelength = WAVELENGTHS.Cu, size = 200 } = options;
  const curve = new Float64Array(Math.round((to - from) / step) + 1);
  for (const { angle, intensity } of peaks) {
    const width = peakWidth(angle, wavelength, size);
    // Broad peaks are lower, because what they scatter stays the same.
    const height = intensity * (peakWidth(angle, wavelength, 200) / width);
    const reach = 12 * width;
    const first = Math.max(0, Math.ceil((angle - reach - from) / step));
    const last = Math.min(curve.length - 1, Math.floor((angle + reach - from) / step));
    for (let i = first; i <= last; i++) {
      const x = (2 * (from + i * step - angle)) / width;
      curve[i]! += height * (0.5 / (1 + x * x) + 0.5 * Math.exp(-Math.LN2 * x * x));
    }
  }
  return curve;
}

/** What a lattice's extra points do: which reflections they cancel. */
export const ABSENCES: Readonly<Record<string, string>> = {
  P: 'Nothing cancels: every set of planes can give a peak.',
  I: 'Only planes whose three numbers add up to an even number give a peak.',
  F: 'Only planes whose three numbers are all odd or all even give a peak.',
  A: 'Only planes with k + l even give a peak.',
  B: 'Only planes with h + l even give a peak.',
  C: 'Only planes with h + k even give a peak.',
  R: 'Only planes for which −h + k + l is a multiple of three give a peak.',
};
