/** Takes pictures of a few views while `pnpm dev` runs: node scripts/shots.ts <folder> */
import { chromium } from '@playwright/test';

const folder = process.argv[2]!;
const browser = await chromium.launch({ channel: 'chromium' });
const take = async (name: string, link: string, width = 1440, height = 900) => {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(name, m.text()));
  page.on('pageerror', (e) => console.log(name, String(e)));
  await page.goto(`http://localhost:5194/${link}`);
  await page.getByRole('slider', { name: 'Peel' }).waitFor();
  if (link.includes('cut='))
    await page
      .getByText(/^(Her left|Their left|His left|Ill lungs)$/)
      .first()
      .waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${folder}/${name}.png` });
  await page.close();
};
await Promise.all([
  take('body', '#/'),
  take('apart', '#/?peel=1&apart=100'),
  take('cut', '#/?cut=top-258&colours=on&part=heart'),
  take('phone', '#/?cut=top-258', 390, 844),
]);
await Promise.all([
  take('brain', '#/?scan=brain'),
  take('brain-white', '#/?scan=brain&peel=2'),
  take('brain-deep', '#/?scan=brain&peel=4'),
  take('brain-apart', '#/?scan=brain&apart=100'),
  take('brain-cut', '#/?scan=brain&cut=front-196'),
  take('brain-phone', '#/?scan=brain', 390, 844),
]);
await Promise.all([
  take('heart', '#/?scan=heart&still=0'),
  take('heart-glass', '#/?scan=heart&still=9&peel=1'),
  take('heart-apart', '#/?scan=heart&still=0&apart=100'),
  take('heart-phone', '#/?scan=heart&still=0', 390, 844),
]);
await Promise.all([
  take('fibres', '#/?scan=fibres'),
  take('fibres-one', '#/?scan=fibres&spots=one'),
  take('fibres-all', '#/?scan=fibres&spots=all'),
  take('fibres-cut', '#/?scan=fibres&fibres=off&cut=front-88&light=ways'),
  take('fibres-phone', '#/?scan=fibres', 390, 844),
]);
await Promise.all([
  take('spine', '#/?scan=spine'),
  take('spine-one', '#/?scan=spine&bone=L3&apart=60'),
  take('spine-apart', '#/?scan=spine&apart=100'),
  take('spine-cut', '#/?scan=spine&cut=top-254&colours=on'),
  take('spine-phone', '#/?scan=spine', 390, 844),
]);
await Promise.all([
  take('roots', '#/?scan=roots'),
  take('roots-threads', '#/?scan=roots&peel=1&part=roots-threads'),
  take('roots-apart', '#/?scan=roots&peel=2&apart=100'),
  take('roots-cut', '#/?scan=roots&cut=top-557'),
  take('roots-phone', '#/?scan=roots', 390, 844),
]);
await Promise.all([
  take('airways', '#/?scan=airways'),
  take('airways-tree', '#/?scan=airways&peel=3'),
  take('airways-patches', '#/?scan=airways&peel=2&part=air-cloud'),
  take('airways-cut', '#/?scan=airways&cut=front-98'),
  take('airways-phone', '#/?scan=airways', 390, 844),
]);
await Promise.all([
  take('arteries', '#/?scan=arteries'),
  take('arteries-ring', '#/?scan=arteries&peel=1&part=art-carotid'),
  take('arteries-flow', '#/?scan=arteries&fibres=on'),
  take('arteries-cut', '#/?scan=arteries&cut=top-103'),
  take('arteries-phone', '#/?scan=arteries', 390, 844),
]);
await browser.close();
