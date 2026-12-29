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
  if (link.includes('cut=')) await page.getByText(/^(Her|Their) left$/).waitFor();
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
await browser.close();
