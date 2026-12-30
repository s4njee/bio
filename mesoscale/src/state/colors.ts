import type { GroupLook, Rgb, Style } from '../engine';
import { type Molecule, molecule } from '../molecules/molecules';
import type { Settings } from './record';

export const toRgb = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16) / 255,
  Number.parseInt(hex.slice(3, 5), 16) / 255,
  Number.parseInt(hex.slice(5, 7), 16) / 255,
];

const mixed = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const WHITE: Rgb = [1, 1, 1];
/** The background of each style. The dark one is the colour of the panel. */
export const GROUNDS: Readonly<Record<Style, string>> = {
  dark: '#0c0b09',
  painting: '#f4ede4',
  grey: '#ffffff',
  neon: '#04060c',
  microscope: '#0b0c0d',
  depth: '#0a0d1c',
};

/** Parts from 8 on are DNA or RNA. */
const NUCLEIC = 8;

function inStyle([dark, paint]: readonly [string, string], style: Style): Rgb {
  if (style === 'painting') return toRgb(paint);
  const color = toRgb(dark);
  if (style === 'grey') {
    // As light as the colour is, but never as light as the paper.
    const light = 0.3 * color[0] + 0.59 * color[1] + 0.11 * color[2];
    const grey = 0.42 + 0.5 * light;
    return [grey, grey, grey];
  }
  if (style === 'microscope' || style === 'depth') {
    // Nearly alike, as under a thin coat of metal. By depth, the engine gives the colours.
    const light = 0.3 * color[0] + 0.59 * color[1] + 0.11 * color[2];
    const grey = 0.58 + 0.34 * light;
    return [grey, grey, grey];
  }
  if (style === 'neon') {
    const most = Math.max(...color);
    return color.map((x) => (x / most) ** 1.7) as unknown as Rgb;
  }
  return color;
}

/** Sixteen colours, one for each part that a shape can have. */
export function colorsOf(one: Molecule, style: Style, hasNucleic: boolean): Rgb[] {
  const base = [one.color, one.paint] as const;
  return Array.from({ length: 16 }, (_, part) => {
    const own = one.parts?.[part] ?? one.parts?.[part % NUCLEIC] ?? base;
    const color = inStyle(own, style);
    // In ribosomes, what is protein is a little paler than what is RNA.
    return hasNucleic && part < NUCLEIC && !one.parts?.[part + NUCLEIC]
      ? mixed(color, WHITE, 0.28)
      : color;
  });
}

/** The styles in which only what is picked out has its own colour, and which colour that is. */
const PICKED: Partial<Record<Style, Style>> = {
  grey: 'painting',
  microscope: 'dark',
  depth: 'dark',
};

export function looksFor(
  groups: readonly { key: string; molecule: string; hasNucleic: boolean }[],
  style: Style,
  focus: string | null,
  hidden: readonly string[],
): Map<string, GroupLook> {
  return new Map(
    groups.map(({ key, molecule: id, hasNucleic }) => [
      key,
      {
        colors: colorsOf(molecule(id), (focus === id && PICKED[style]) || style, hasNucleic),
        own: focus === id,
        shown: hidden.includes(id) ? 'no' : focus && focus !== id ? 'faint' : 'yes',
      },
    ]),
  );
}

/** For dots in lists: the colour that it has in the picture. */
export function dotOf(one: Molecule, { style, focus }: Pick<Settings, 'style' | 'focus'>): string {
  const shown = (focus === one.id && PICKED[style]) || style;
  if (shown === 'painting') return one.paint;
  if (shown === 'dark' || shown === 'neon') return one.color;
  const [grey] = inStyle([one.color, one.paint], style);
  return `rgb(${Array(3)
    .fill(Math.round(255 * grey))
    .join(' ')})`;
}
