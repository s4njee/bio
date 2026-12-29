import type { Engine } from '../engine';
import type { SceneSpec } from '../scenes';
import { textOf } from '../scenes/texts';
import { percent } from '../util/text';
import { type Settings, STYLES } from './record';

/** A round length that is about a sixth of the picture, and how long it is in pixels. */
export function scaleBar(
  viewHeight: number,
  pixels: number,
  wanted = 110,
): { nm: number; px: number } {
  const perNm = pixels / viewHeight;
  const rounds = [1, 2, 5, 10, 20, 50, 100, 200, 500];
  const nm = rounds.findLast((one) => one * perNm <= wanted) ?? 1;
  return { nm, px: nm * perNm };
}

export const isLight = (settings: Settings): boolean =>
  settings.style === 'painting' || settings.style === 'grey';

/** Says all that someone needs to know who only has the picture. */
export function captionFor(scene: SceneSpec, settings: Settings, usual: number): string {
  const parts = [
    `${scene.name}, drawn with Mesoscale from structures of the Protein Data Bank.`,
    `Large molecules fill ${percent(usual * settings.crowding)} of the space${
      Math.abs(settings.crowding - 1) < 0.01 ? `, about as in ${scene.crowd}` : ''
    }.`,
  ];
  if (settings.clear > 0) parts.push('Some molecules in front were left out.');
  if (settings.cut < 1) parts.push('The front is cut away.');
  if (settings.hidden.length) parts.push('Some kinds are hidden.');
  parts.push('Water and small molecules are not shown.', textOf(scene.id).honest);
  return parts.join(' ');
}

export async function savePicture(
  engine: Engine,
  scene: SceneSpec,
  settings: Settings,
  { width, height, bar }: { width: number; height: number; bar: boolean },
): Promise<{ name: string; blob: Blob }> {
  const data = await engine.image(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.putImageData(data, 0, 0);
  if (bar) {
    const unit = height / 900;
    const { nm, px } = scaleBar(engine.getView().height, height, width / 6);
    const [x, y] = [28 * unit, height - 30 * unit];
    context.fillStyle = isLight(settings) ? '#1a1612' : '#ffffff';
    context.fillRect(x, y, px, 4 * unit);
    context.font = `500 ${20 * unit}px "Xcalibur Inter", Inter, system-ui, sans-serif`;
    context.fillText(`${nm} nm`, x, y - 10 * unit);
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (made) => (made ? resolve(made) : reject(new Error('The browser couldn’t make the file.'))),
      'image/png',
    ),
  );
  const style = STYLES.find(({ value }) => value === settings.style)!.label.toLowerCase();
  return { name: `mesoscale-${scene.id}-${style}.png`, blob };
}
