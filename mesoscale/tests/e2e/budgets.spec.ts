import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, status, test } from './fixtures';

test('the first page needs under 100 kB of compressed JavaScript', () => {
  const page = readFileSync('dist/index.html', 'utf8');
  const shell = readdirSync('dist/assets').filter(
    (name) => name.endsWith('.js') && page.includes(name),
  );
  expect(shell.length).toBeGreaterThan(0);
  const size = shell.reduce(
    (sum, name) => sum + gzipSync(readFileSync(`dist/assets/${name}`)).length,
    0,
  );
  expect(size).toBeLessThan(100_000);
});

test('the first place is there in under two seconds', async ({ page }) => {
  test.skip(!!process.env.CI, 'Machines without a graphics card are slower.');
  const start = Date.now();
  await page.goto('/#/bacterium');
  await expect(status(page)).toContainText('large molecules');
  expect(Date.now() - start).toBeLessThan(2000);
});
