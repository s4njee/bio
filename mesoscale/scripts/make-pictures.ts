/**
 * Makes the pictures of the start page, with the app itself. Run with `pnpm pictures` while
 * `pnpm dev` runs.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

/** As in src/scenes/index.ts, which Node can’t read without the app’s bundler. */
const ALL = [
  'bacterium',
  'slice',
  'cells',
  'envelope',
  'walls',
  'resistance',
  'gene',
  'ribosomes',
  'mitochondrion',
  'crista',
  'chloroplast',
  'tracks',
  'crawl',
  'pull',
  'factory',
  'motor',
  'fork',
  'killer',
  'synapse',
  'nucleus',
  'virus',
  'vaccine',
  'defence',
  'muscle',
  'cilium',
  'phage',
  'rod',
  'bud',
  'redcell',
  'pdh',
  'fat',
  'shredder',
  'clot',
];
/** `pnpm pictures synapse` makes only that one anew. */
const SCENES = process.argv.length > 2 ? process.argv.slice(2) : ALL;
const FOLDER = 'src/ui/start/pictures';
/** Closer than the app begins, for a small picture. */
const VIEWS: Record<string, string> = {
  bacterium: 'view=0.1002,-0.1733,-0.0179,0.9796,6,2,10,76',
  // Face on, with the whole cell in the frame.
  slice: 'view=0,0,0,1,0,0,0,900',
  bud: 'view=0.0498,-0.0798,-0.004,0.9956,0,6,0,190',
};

mkdirSync(FOLDER, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({
  viewport: { width: 1600, height: 900 },
  reducedMotion: 'reduce',
});
for (const id of SCENES) {
  await page.goto('about:blank');
  await page.goto(
    `http://localhost:${process.env.PORT ?? 5176}/#/${id}${VIEWS[id] ? `?${VIEWS[id]}` : ''}`,
  );
  await page.waitForFunction(() => document.querySelector('.status-bar .number')?.textContent);
  const data = await page.evaluate(async () => {
    const app = (
      window as unknown as {
        mesoscale: {
          engine(): { image(w: number, h: number): Promise<ImageData>; settled(): Promise<void> };
        };
      }
    ).mesoscale;
    await app.engine().settled();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [1280, 800];
    const picture = await createImageBitmap(await app.engine().image(1280, 800));
    [canvas.width, canvas.height] = [720, 450];
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, 720, 450);
    return canvas.toDataURL('image/webp', 0.82);
  });
  const bytes = Buffer.from(data.split(',')[1]!, 'base64');
  writeFileSync(`${FOLDER}/${id}.webp`, bytes);
  console.log(id, `${Math.round(bytes.length / 1024)} kB`);
}
await browser.close();
