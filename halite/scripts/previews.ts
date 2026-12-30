/* eslint-disable @typescript-eslint/no-explicit-any -- the page loads the app's own modules by address */
/**
 * Makes the films and pictures of Halite that other pages show, in `previews/`. Run
 * `node scripts/previews.ts` while `pnpm dev` runs. It needs ffmpeg.
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = 'http://localhost:5174/';
const FOLDER = 'previews';
const FRAMES = 144;
const [WIDTH, HEIGHT] = [1120, 1302];

const bytes = (address: string) => Buffer.from(address.split(',')[1]!, 'base64');
const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

mkdirSync(FOLDER, { recursive: true });
const frames = mkdtempSync(join(tmpdir(), 'halite-film-'));
const browser = await chromium.launch({ channel: 'chromium' });

/** With the browser, as not every ffmpeg can write WebP. */
async function toWebp(from: string, width: number, height: number, quality: number, to: string) {
  const page = await browser.newPage();
  const picture = await page.evaluate(
    async ([address, w, h, q]) => {
      const image = new Image();
      image.src = address;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [w, h];
      const context = canvas.getContext('2d')!;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, w, h);
      return canvas.toDataURL('image/webp', q);
    },
    [
      `data:image/png;base64,${readFileSync(from).toString('base64')}`,
      width,
      height,
      quality,
    ] as const,
  );
  writeFileSync(to, bytes(picture));
  await page.close();
}

// Salt, once around, as the app itself draws it.
const film = await browser.newPage({ reducedMotion: 'reduce' });
await film.goto(SITE);
await film.evaluate(
  async ([width, height]) => {
    const from = (path: string) => import(/* @vite-ignore */ path) as Promise<any>;
    const { createEngine, START_VIEW, DEFAULT_LOOK, about, multiply } =
      await from('/src/engine/index.ts');
    const { buildScene } = await from('/src/model/scene.ts');
    const { findEntry, loadEntry } = await from('/src/data/library.ts');
    const { DEFAULT_VIEW } = await from('/src/model/types.ts');
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;inset:0 auto auto 0;width:${width! / 2}px;height:${height! / 2}px`;
    document.body.append(host);
    const engine = await createEngine(host);
    const entry = findEntry('salt');
    const crystal = await loadEntry(entry);
    const view = { ...DEFAULT_VIEW, ...entry.view };
    const source = { kind: 'library', id: 'salt' };
    engine.setScenes([buildScene({ name: 'salt', source, crystal, view }, { names: {} })]);
    engine.setLook(DEFAULT_LOOK);
    const start = { ...engine.fitted(), rotation: START_VIEW.rotation };
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [width!, height!];
    (window as any).frameAt = async (turn: number) => {
      const rotation = multiply(about([0, 1, 0], turn), start.rotation);
      engine.setView({ ...start, rotation, height: 0.94 * start.height });
      const { background } = DEFAULT_LOOK;
      canvas
        .getContext('2d')!
        .putImageData(await engine.image({ width, height, background }), 0, 0);
      return canvas.toDataURL('image/png');
    };
  },
  [WIDTH, HEIGHT],
);
for (let i = 0; i < FRAMES; i++) {
  const turn = (2 * Math.PI * i) / FRAMES;
  const picture = await film.evaluate((angle) => (window as any).frameAt(angle) as string, turn);
  writeFileSync(join(frames, `${String(i).padStart(3, '0')}.png`), bytes(picture));
}
await film.close();

for (const [name, size, crf] of [
  ['halite-large', `${WIDTH}:${HEIGHT}`, '20'],
  ['halite', '760:884', '20'],
] as const) {
  const scale = `scale=${size}:flags=lanczos`;
  // prettier-ignore
  ffmpeg('-framerate', '20', '-i', join(frames, '%03d.png'), '-vf', `${scale}:out_range=pc:out_color_matrix=bt601`,
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuvj420p',
    '-color_range', 'pc', '-colorspace', 'bt470bg', '-movflags', '+faststart', '-an',
    `${FOLDER}/${name}.mp4`);
  const [width, height] = size.split(':').map(Number);
  await toWebp(join(frames, '000.png'), width!, height!, 0.9, `${FOLDER}/${name}.webp`);
}

// The whole window, with quartz and its planes.
const page = await browser.newPage({
  viewport: { width: 1360, height: 850 },
  deviceScaleFactor: 1.5,
  reducedMotion: 'reduce',
});
await page.goto(SITE);
await page.evaluate(() => localStorage.setItem('halite.walkthrough', 'done'));
await page.goto(`${SITE}#/salt`);
await page.reload();
await page.getByText('Sodium', { exact: true }).first().waitFor();
await page.keyboard.press('/');
await page.getByLabel('Halite>').fill('open quartz');
await page.getByLabel('Halite>').press('Enter');
await page.getByText('Silicon', { exact: true }).first().waitFor();
await page.getByRole('button', { name: 'Close', exact: true }).last().click();
await page.getByRole('tab', { name: 'Planes' }).click();
await page.mouse.move(5, 845);
await page.waitForTimeout(2500);
await page.screenshot({ path: join(frames, 'window.png') });
await toWebp(join(frames, 'window.png'), 2040, 1275, 0.9, `${FOLDER}/halite-window.webp`);

await browser.close();
rmSync(frames, { recursive: true });
