import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, panel, test } from './fixtures';

test('the shell is under 150 kB of compressed JavaScript', () => {
  const page = readFileSync('dist/index.html', 'utf8');
  const shell = readdirSync('dist/assets').filter(
    (name) => name.endsWith('.js') && page.includes(name),
  );
  expect(shell.length).toBeGreaterThan(0);
  const size = shell.reduce(
    (sum, name) => sum + gzipSync(readFileSync(`dist/assets/${name}`)).length,
    0,
  );
  expect(size).toBeLessThan(150_000);
});

test('the first crystal is there in under two seconds', async ({ page }) => {
  test.skip(!!process.env.CI, 'Machines without a graphics card are slower.');
  const start = Date.now();
  await page.goto('/#/salt');
  await expect(panel(page)).toContainText('NaCl');
  await expect(page.locator('.scene-labels > *').first()).toBeAttached();
  expect(Date.now() - start).toBeLessThan(2000);
});
