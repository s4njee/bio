import type { Slices } from './load.ts';
import { unzipped } from './load.ts';

export type Way = 'top' | 'front' | 'side';
export type WindowId =
  'soft' | 'lung' | 'bone' | 'all' | 'matter' | 'fibres' | 'film' | 'blood' | 'ways' | 'nerves';

/** Which brightness is black and which is white, as radiologists set it. */
export interface Window {
  readonly value: WindowId;
  readonly label: string;
  readonly low: number;
  readonly high: number;
  readonly text: string;
  /** Shows colours that were measured, not shades of grey. */
  readonly isColour?: true;
}

export const WINDOWS: readonly Window[] = [
  {
    value: 'soft',
    label: 'Soft parts',
    low: -160,
    high: 240,
    text: 'Fat is dark grey, organs and muscles are lighter. All bones are just white, and all air is just black.',
  },
  {
    value: 'lung',
    label: 'Lungs',
    low: -1350,
    high: 150,
    text: 'The air in the lungs is no longer black, so that the vessels in them can be seen. Everything soft is white.',
  },
  {
    value: 'bone',
    label: 'Bones',
    low: -400,
    high: 1400,
    text: 'Bones show their hard outside and their spongy inside. Organs melt into one grey.',
  },
];

/** For the two pairs of lungs, which are about air first. */
export const AIRWAY_WINDOWS: readonly Window[] = [
  {
    ...WINDOWS[1]!,
    text: 'Air is dark grey, so vessels and cloudy patches stand out in it. Everything soft is white.',
  },
  {
    ...WINDOWS[0]!,
    text: 'The lungs are just black now. Around them one can tell muscle, fat, blood and water apart.',
  },
  WINDOWS[2]!,
];

/** For the brain. The usual white matter is 100. */
export const BRAIN_WINDOWS: readonly Window[] = [
  {
    value: 'all',
    label: 'Everything',
    low: 30,
    high: 215,
    text: 'From the liquid, which is nearly black, to the brightest folds.',
  },
  {
    value: 'matter',
    label: 'Grey and white',
    low: 82,
    high: 160,
    text: 'The outer layer stands out brightly from the white matter. In this kind of MRI grey matter is the brighter one.',
  },
  {
    value: 'fibres',
    label: 'Fibres',
    low: 62,
    high: 132,
    text: 'Shows what differs within the white matter: bundles of fibres, and the dark parts deep inside.',
  },
];

/** For the person whose fibres were measured. The usual white matter is 100 again, but the brightest. */
export const PERSON_WINDOWS: readonly Window[] = [
  {
    value: 'all',
    label: 'Everything',
    low: 4,
    high: 118,
    text: 'From the liquid, which is nearly black, to the white matter, which is the brightest.',
  },
  {
    value: 'matter',
    label: 'Grey and white',
    low: 52,
    high: 104,
    text: 'The outer layer stands out darkly from the white matter. In this kind of MRI the names fit what one sees.',
  },
  {
    value: 'ways',
    label: 'Directions',
    low: 0,
    high: 255,
    isColour: true,
    text: 'The way in which water moves most easily: red to the left and right, green to the front and back, blue up and down. The brighter, the more orderly.',
  },
];

/** For the lower back. The inside of a vertebra is 100. */
export const SPINE_WINDOWS: readonly Window[] = [
  {
    value: 'all',
    label: 'Everything',
    low: 0,
    high: 340,
    text: 'Water and fat are bright, bone is grey, and muscles and ligaments are nearly black.',
  },
  {
    value: 'bone',
    label: 'Bones and discs',
    low: 10,
    high: 190,
    text: 'The marrow in the bones stands out from their dark rim, and the watery core of a disc from its ring. All liquid is just white.',
  },
  {
    value: 'nerves',
    label: 'Cord and roots',
    low: 40,
    high: 520,
    text: 'The liquid is no longer all white, so that the cord and its roots stand out in it.',
  },
];

/** For the nerve roots. The liquid is 100. */
export const ROOT_WINDOWS: readonly Window[] = [
  {
    value: 'all',
    label: 'Everything',
    low: 0,
    high: 100,
    text: 'The liquid is white. The cord and the roots in it are dark, and so are bones and muscles.',
  },
  {
    value: 'nerves',
    label: 'Cord and roots',
    low: 15,
    high: 125,
    text: 'The liquid is light grey, so the finest roots stand out in it as dark dots or lines.',
  },
];

/** For the arteries. The usual tissue is 100. */
export const ARTERY_WINDOWS: readonly Window[] = [
  {
    value: 'all',
    label: 'Everything',
    low: 20,
    high: 260,
    text: 'Fresh blood is white. The brain around it is an even grey, because this scan was made to show blood and nothing else.',
  },
  {
    value: 'blood',
    label: 'Blood only',
    low: 105,
    high: 330,
    text: 'The brain is nearly black. The finest arteries stand out as dots where the slice cuts them, and as lines where they run along it.',
  },
];

/** The steps in which arteries.py kept the brightness. */
export const arteryBrightnessOf = (kept: number): number => Math.max(0, kept - 12) / 0.55;

/** The steps in which roots.py kept the brightness. */
export const rootBrightnessOf = (kept: number): number => Math.max(0, kept - 12) / 1.75;

/** The steps in which spine.py kept the brightness: liquid is far brighter than all the rest. */
export const spineBrightnessOf = (kept: number): number =>
  kept < 180 ? (Math.max(0, kept - 12) * 200) / 168 : 200 + ((kept - 180) * 400) / 75;

/** For the film of the heart. */
export const HEART_WINDOWS: readonly Window[] = [
  {
    value: 'film',
    label: 'Everything',
    low: 10,
    high: 235,
    text: 'From the air in the lungs, which is nearly black, to fat, which is white. Blood is light grey and muscle dark grey.',
  },
  {
    value: 'blood',
    label: 'Blood',
    low: 95,
    high: 215,
    text: 'Muscle turns nearly black, so that the blood stands out. Fat is as bright as blood, so not all that is bright is blood.',
  },
];

/** The steps in which prepare.py kept the brightness. */
const [FROM, TO] = [
  [1, 60, 212, 255],
  [-1024, -200, 300, 2000],
];
export function brightnessOf(kept: number): number {
  let i = 1;
  while (i < FROM!.length - 1 && kept > FROM![i]!) i++;
  const t = (kept - FROM![i - 1]!) / (FROM![i]! - FROM![i - 1]!);
  return TO![i - 1]! + t * (TO![i]! - TO![i - 1]!);
}

/** Her scan: how bright each point is, and which part it belongs to. */
export interface Scan {
  readonly size: readonly [number, number, number];
  readonly low: readonly [number, number, number];
  readonly grey: Uint8Array;
  /** Red, green and blue for each point, if directions were measured. */
  readonly colours: Uint8Array | null;
  /** What a kept shade means, in the unit of this scan. */
  readonly brightnessOf: (kept: number) => number;
  readonly owner: Uint8Array;
}

export async function loadScan(
  root: string,
  kind: string,
  slices: Slices,
  brightness: Scan['brightnessOf'],
  hasColours = false,
): Promise<Scan> {
  const owner = fetch(`${root}owner.bin`).then((response) => {
    if (!response.ok) throw new Error('The slices didn’t load.');
    return unzipped(response);
  });
  const grey = await readSheets(`${root}${kind}`, slices, 1);
  const colours = hasColours ? await readSheets(`${root}ways`, slices, 3) : null;
  return {
    size: slices.size,
    low: slices.low,
    grey,
    colours,
    brightnessOf: brightness,
    owner: new Uint8Array(await owner),
  };
}

/** All slices of one kind, with one number for each point or with three. */
async function readSheets(name: string, slices: Slices, numbers: 1 | 3): Promise<Uint8Array> {
  const [w, h, d] = slices.size;
  const { across, down, sheets } = slices;
  const out = new Uint8Array(numbers * w * h * d);
  const canvas = new OffscreenCanvas(across * w, down * h);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  // One after the other: all at once would need half a gigabyte for a moment.
  for (let sheet = 0; sheet < sheets; sheet++) {
    const response = await fetch(`${name}-${sheet}.webp`);
    if (!response.ok) throw new Error('The slices didn’t load.');
    const image = await createImageBitmap(await response.blob(), {
      colorSpaceConversion: 'none',
    });
    context.drawImage(image, 0, 0);
    image.close();
    const { data } = context.getImageData(0, 0, across * w, down * h);
    const first = sheet * across * down;
    for (let i = 0; i < across * down && first + i < d; i++) {
      const [left, top] = [(i % across) * w, Math.floor(i / across) * h];
      for (let y = 0; y < h; y++) {
        // On the sheets her front is at the top and her right is at the left.
        const row = across * w * (top + h - 1 - y) + left;
        const to = w * (y + h * (first + i));
        for (let x = 0; x < w; x++)
          for (let k = 0; k < numbers; k++)
            out[numbers * (to + x) + k] = data[4 * (row + w - 1 - x) + k]!;
      }
    }
  }
  return out;
}

/** How wide and high a slice is, and how many there are. */
export function shapeOf(size: Scan['size'], way: Way): readonly [number, number, number] {
  const [w, h, d] = size;
  return way === 'top' ? [w, h, d] : way === 'front' ? [w, d, h] : [h, d, w];
}

/** Where a point of a picture is in the scan. Her front or her head is up, her right at the left. */
export function pointOf(size: Scan['size'], way: Way, at: number, x: number, y: number): number {
  const [w, h, d] = size;
  if (way === 'top') return w - 1 - x + w * (h - 1 - y + h * at);
  if (way === 'front') return w - 1 - x + w * (at + h * (d - 1 - y));
  return at + w * (h - 1 - x + h * (d - 1 - y));
}

export type Tint = readonly [number, number, number];

/** One slice, as a picture. What lies outside her is clear. */
export function drawSlice(
  scan: Scan,
  way: Way,
  at: number,
  window: Window,
  tints: readonly (Tint | null)[] | null,
  marked: ReadonlySet<number>,
): ImageData {
  const [wide, high] = shapeOf(scan.size, way);
  const { low, high: top } = window;
  const colours = window.isColour ? scan.colours : null;
  const steps = Uint8Array.from({ length: 256 }, (_, kept) =>
    Math.max(0, Math.min(255, (255 * (scan.brightnessOf(kept) - low)) / (top - low))),
  );
  const image = new ImageData(wide, high);
  const { data } = image;
  for (let y = 0, i = 0; y < high; y++) {
    for (let x = 0; x < wide; x++, i += 4) {
      const p = pointOf(scan.size, way, at, x, y);
      const kept = scan.grey[p]!;
      // The pictures of the slices are squeezed, so what was 0 can be a little more.
      const isIn = kept > 4 || isInside(scan, p);
      if (!isIn) continue;
      const grey = steps[kept]!;
      const who = scan.owner[p]!;
      const tint = tints?.[who];
      const much = marked.has(who) ? 0.55 : tint ? 0.32 : 0;
      const color = tint ?? MARK;
      for (let k = 0; k < 3; k++) {
        const own = colours ? colours[3 * p + k]! : grey;
        data[i + k] = own + (color[k]! - own) * much;
      }
      data[i + 3] = 255;
    }
  }
  return image;
}
export const MARK: Tint = [243, 176, 106];
const isInside = (scan: Scan, p: number) => scan.owner[p]! > 0;

/** As an X-ray picture: all that lies one behind the other, added up. */
export function drawShadow(scan: Scan, way: Way): ImageData {
  const [wide, high, deep] = shapeOf(scan.size, way);
  // Air stops nothing. Bone stops even more of the softer rays that plain pictures are made with.
  const stops = Float32Array.from({ length: 256 }, (_, kept) => {
    const hu = scan.brightnessOf(kept);
    return kept > 4 ? Math.max(0, 1 + hu / 1000) + Math.max(0, hu - 150) / 300 : 0;
  });
  const sums = new Float32Array(wide * high);
  for (let at = 0; at < deep; at++) {
    for (let y = 0, i = 0; y < high; y++) {
      for (let x = 0; x < wide; x++, i++) {
        sums[i]! += stops[scan.grey[pointOf(scan.size, way, at, x, y)]!]!;
      }
    }
  }
  const sorted = sums.filter((v) => v > 3).sort();
  const most = sorted[Math.floor(sorted.length * 0.995)] ?? 1;
  const image = new ImageData(wide, high);
  sums.forEach((sum, i) => {
    // The film gets darker where more gets through.
    const v = 255 * Math.min(1, sum / most) ** 1.25;
    image.data.set([v, v, v, sum > 3 ? 255 : 0], 4 * i);
  });
  return image;
}
