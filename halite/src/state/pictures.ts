import type { Engine } from '../engine';
import { activeObject, type Model } from '../model/types';
import { describeFormula } from '../model/describe';
import { legendOf } from '../model/legend';
import { toHex } from '../ui/theme/element-colors';
import { downloadFile } from '../ui/download';

export interface PictureOptions {
  readonly width: number;
  readonly height: number;
  readonly background: number | null;
  readonly legend?: boolean;
  readonly scale?: boolean;
}

/** Draws the scene with its labels, a legend and a scale bar. */
export async function drawPicture(
  engine: Engine,
  model: Model,
  options: PictureOptions,
  pane = 0,
): Promise<HTMLCanvasElement> {
  const { width, height, background, legend = true, scale = true } = options;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.putImageData(await engine.image({ width, height, background }, pane), 0, 0);
  const isDark =
    background !== null &&
    ((background >> 16) & 255) + ((background >> 8) & 255) + (background & 255) < 380;
  const ink = isDark ? '#fafafa' : '#111318';
  const size = Math.max(11, Math.round(height / 42));
  const font = (weight = 500) => `${weight} ${size}px "Xcalibur Inter", system-ui, sans-serif`;
  context.textBaseline = 'middle';

  context.textAlign = 'center';
  context.font = font(600);
  context.lineJoin = 'round';
  for (const { text, x, y } of engine.labelsIn(width, height, pane)) {
    context.strokeStyle = isDark ? '#000000c0' : '#ffffffe0';
    context.lineWidth = size / 3.5;
    context.strokeText(text, x, y);
    context.fillStyle = ink;
    context.fillText(text, x, y);
  }

  const object = activeObject(model);
  const margin = size * 1.4;
  if (legend && object) {
    context.font = font();
    context.textAlign = 'left';
    const entries = legendOf(object);
    entries.forEach(({ name, color }, i) => {
      const y = height - margin - (entries.length - 1 - i) * size * 1.6;
      context.beginPath();
      context.arc(margin + size / 2, y, size / 2, 0, 2 * Math.PI);
      context.fillStyle = toHex(color);
      context.fill();
      context.strokeStyle = isDark ? '#00000080' : '#00000040';
      context.lineWidth = Math.max(1, size / 14);
      context.stroke();
      context.fillStyle = ink;
      context.fillText(name, margin + size * 1.4, y);
    });
  }
  if (scale && !model.drawing.perspective) {
    // A round number of ångströms, about a sixth of the picture.
    const each = height / engine.getView().height;
    const long = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].findLast((n) => n * each < width / 5) ?? 0.5;
    const [right, y] = [width - margin, height - margin];
    context.strokeStyle = ink;
    context.lineWidth = Math.max(2, size / 6);
    context.beginPath();
    context.moveTo(right - long * each, y);
    context.lineTo(right, y);
    context.stroke();
    context.fillStyle = ink;
    context.font = font();
    context.textAlign = 'center';
    context.fillText(
      long >= 10 ? `${long / 10} nm` : `${long} Å`,
      right - (long * each) / 2,
      y - size,
    );
  }
  return canvas;
}

export const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The picture is too large.'))),
      'image/png',
    ),
  );

export async function savePicture(
  engine: Engine,
  model: Model,
  options: PictureOptions,
): Promise<string> {
  const object = activeObject(model);
  const name = `${object?.name ?? 'halite'}.png`;
  downloadFile(name, await toBlob(await drawPicture(engine, model, options)));
  return `Saved ${name}, ${options.width} × ${options.height} pixels`;
}

/** What to write under a figure. */
export function captionFor(model: Model): string {
  const object = activeObject(model);
  if (!object) return '';
  const { crystal } = object;
  const source = crystal.citation
    ? ` Structure: ${crystal.citation}${crystal.cod ? `, COD ${crystal.cod}` : ''}.`
    : '';
  return `${crystal.name}, ${describeFormula(crystal)}.${source} Drawn with Halite.`;
}
