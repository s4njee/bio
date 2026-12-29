import { type Body, unzipped } from './load.ts';
import {
  drawShadow,
  drawSlice,
  MARK,
  pointOf,
  type Scan,
  shapeOf,
  type Tint,
  type Way,
  type Window,
} from './scan.ts';

/** Where a slice lies, in mm from the middle: to the left, up and to the front. */
export interface Place {
  /** The upper left of its picture. */
  readonly corner: readonly [number, number, number];
  /** From there to the upper right, and to the lower left. */
  readonly along: readonly [number, number, number];
  readonly down: readonly [number, number, number];
}

/** Slices that were filmed, each lying as it was taken. */
export interface FilmFacts {
  /** How many points each picture is wide and high. */
  readonly tile: number;
  readonly count: number;
  readonly ways: Readonly<
    Record<Way, { readonly first: number; readonly planes: readonly Place[] }>
  >;
}

/** What gives the pictures of a scan, whether it stands still or moves. */
export interface Slicer {
  shape(way: Way): readonly [wide: number, high: number];
  draw(
    way: Way,
    at: number,
    moment: number,
    window: Window,
    tints: readonly (Tint | null)[] | null,
    marked: ReadonlySet<number>,
  ): ImageData;
  /** What is at a point of a picture: how bright it is there, and the number of the part. */
  spot(
    way: Way,
    at: number,
    moment: number,
    x: number,
    y: number,
  ): { readonly who: number; readonly kept: number } | null;
  readonly shadow: ((way: Way) => ImageData) | null;
  readonly brightnessOf: (kept: number) => number;
}

/** How many slices there are, also before they are loaded. */
export const countOf = (body: Pick<Body, 'slices' | 'film'>, way: Way): number =>
  body.film ? body.film.ways[way].planes.length : shapeOf(body.slices.size, way)[2];

/** A scan of points on a grid, which can be cut anywhere. */
export function slicerOf(scan: Scan): Slicer {
  // From the side one starts at her right, which is the far end of the scan.
  const place = (way: Way, at: number) => (way === 'side' ? scan.size[0] - 1 - at : at);
  return {
    shape: (way) => [shapeOf(scan.size, way)[0], shapeOf(scan.size, way)[1]],
    draw: (way, at, _, window, tints, marked) =>
      drawSlice(scan, way, place(way, at), window, tints, marked),
    spot(way, at, _, x, y) {
      const p = pointOf(scan.size, way, place(way, at), x, y);
      const [who, kept] = [scan.owner[p]!, scan.grey[p]!];
      return kept <= 4 && !who ? null : { who, kept };
    },
    shadow: (way) => drawShadow(scan, way),
    brightnessOf: scan.brightnessOf,
  };
}

/** A film can only be cut where its slices were taken. */
export async function loadFilm(root: string, body: Body): Promise<Slicer> {
  const { film, slices } = body;
  const { tile, count, ways } = film!;
  const { across, down, sheets } = slices;
  const size = tile * tile;
  const grey = new Uint8Array(sheets * count * size);
  const get = async (name: string) => {
    const response = await fetch(root + name);
    if (!response.ok) throw new Error('The slices didn’t load.');
    return response;
  };
  const names = get('owner.bin').then(unzipped);
  const one = async (moment: number) => {
    const image = await createImageBitmap(await (await get(`film-${moment}.webp`)).blob(), {
      colorSpaceConversion: 'none',
    });
    const canvas = new OffscreenCanvas(across * tile, down * tile);
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    image.close();
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < count; i++) {
      const [left, top] = [(i % across) * tile, Math.floor(i / across) * tile];
      const to = (moment * count + i) * size;
      for (let y = 0; y < tile; y++)
        for (let x = 0; x < tile; x++)
          grey[to + y * tile + x] = data[4 * ((top + y) * across * tile + left + x)]!;
    }
  };
  await Promise.all(Array.from({ length: sheets }, (_, moment) => one(moment)));
  const owner = new Uint8Array(await names);
  const start = (way: Way, at: number, moment: number) =>
    (moment * count + ways[way].first + at) * size;
  return {
    shape: () => [tile, tile],
    draw(way, at, moment, { low, high }, tints, marked) {
      const image = new ImageData(tile, tile);
      const { data } = image;
      const from = start(way, at, moment);
      for (let p = 0, i = 0; p < size; p++, i += 4) {
        const light = Math.max(0, Math.min(255, (255 * (grey[from + p]! - low)) / (high - low)));
        const who = owner[from + p]!;
        const tint = tints?.[who];
        const much = marked.has(who) ? 0.55 : tint ? 0.32 : 0;
        const color = tint ?? MARK;
        for (let k = 0; k < 3; k++) data[i + k] = light + (color[k]! - light) * much;
        data[i + 3] = 255;
      }
      return image;
    },
    spot(way, at, moment, x, y) {
      const p = start(way, at, moment) + y * tile + x;
      return { who: owner[p]!, kept: grey[p]! };
    },
    shadow: null,
    brightnessOf: (kept) => kept,
  };
}
