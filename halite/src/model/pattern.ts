import { type Peak, WAVELENGTHS } from '../crystal';
import { isGlass } from '../data/library';
import type { CrystalObject, MeasuredPattern, PatternView } from './types';

/** In ångströms, of a tube by its element or of a number. */
export const wavelengthOf = ({ source }: Pick<PatternView, 'source'>): number =>
  WAVELENGTHS[source as keyof typeof WAVELENGTHS] ?? Number(source);

/** Files of measured patterns, by their ending. */
export const PATTERN_FILE = /\.(xy|xye|csv|dat|asc)$/i;

/** Reads the first two columns of numbers: the angle 2θ in degrees, and the counts. */
export function readPattern(text: string): MeasuredPattern['points'] | null {
  // Where a semicolon is between the columns, the comma is a decimal point.
  const hasCommas = text.includes(';') && !/\d\.\d/.test(text);
  const points: [number, number][] = [];
  for (const line of text.split(/\r?\n/)) {
    const words = (hasCommas ? line.replaceAll(',', '.') : line).trim().split(/[\s,;]+/);
    const [angle, value] = [words[0], words[1]].map((word) => (word ? Number(word) : NaN));
    if (Number.isFinite(angle) && Number.isFinite(value) && angle! > 0 && angle! < 180)
      points.push([angle!, value!]);
  }
  points.sort((p, q) => p[0] - q[0]);
  return points.length >= 20 && points.some(([, value]) => value !== points[0]![1]) ? points : null;
}

/** Peaks that stand clear of what is around them, as angles. */
export function peaksIn(points: MeasuredPattern['points'], from = 10, to = 90): number[] {
  const seen = points.filter(([angle]) => angle >= from && angle <= to);
  if (seen.length === 0) return [];
  const values = seen.map(([, value]) => value);
  const height = Math.max(...values) - Math.min(...values) || 1;
  const found: number[] = [];
  seen.forEach(([angle, value], i) => {
    let [start, end] = [i, i];
    while (start > 0 && angle - seen[start - 1]![0] <= 1.5) start--;
    while (end < seen.length - 1 && seen[end + 1]![0] - angle <= 1.5) end++;
    const near = seen.slice(start, end + 1);
    const isTop = near.every(([a, v]) => Math.abs(a - angle) > 0.4 || v <= value);
    const low = Math.min(...near.map(([, v]) => v));
    if (isTop && value - low > 0.08 * height && angle - (found.at(-1) ?? 0) > 0.4)
      found.push(angle);
  });
  return found;
}

/** Peaks of a measurement that a crystal can't have made. */
export const unexplained = (points: MeasuredPattern['points'], peaks: readonly Peak[]): number[] =>
  peaksIn(points).filter(
    (angle) => !peaks.some((peak) => peak.intensity >= 0.5 && Math.abs(peak.angle - angle) < 0.35),
  );

/**
 * How wide the grains are, in nanometres. As far as a glass has any order, it is that of a crystal a
 * few atoms wide.
 */
export const grainSizeOf = (object: CrystalObject, size: number): number =>
  isGlass(object) ? Math.min(1.4, size) : size;
