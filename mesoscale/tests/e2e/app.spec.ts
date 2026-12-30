import { readFileSync } from 'node:fs';
import { expect, open, panel, startPage, status, test, viewport } from './fixtures';

const PLACES = [
  ['bacterium', 'Inside a bacterium'],
  ['slice', 'A bacterium cut across'],
  ['cells', 'Four crowds, side by side'],
  ['envelope', 'The wall of a bacterium'],
  ['walls', 'Two kinds of wall'],
  ['carboxysome', 'A factory with walls'],
  ['resistance', 'How bacteria resist'],
  ['gene', 'From gene to protein'],
  ['ribosomes', 'Ribosomes at work'],
  ['mitochondrion', 'A mitochondrion, cut open'],
  ['chloroplast', 'Inside a leaf'],
  ['synapse', 'Where two nerve cells meet'],
  ['crista', 'The fold of a mitochondrion'],
  ['tracks', 'Tracks in a cell'],
  ['engines', 'Four motors'],
  ['centriole', 'The centriole'],
  ['apoptosome', 'The wheel of death'],
  ['nucleus', 'The gate of the nucleus'],
  ['virus', 'A coronavirus, cut open'],
  ['vaccine', 'How an mRNA vaccine works'],
  ['defence', 'How your defence learns'],
  ['muscle', 'Inside a beating heart'],
  ['cilium', 'A beating hair, cut across'],
  ['phage', 'A virus lands on a bacterium'],
  ['rod', 'Where your eye catches light'],
  ['bud', 'A bubble in a cage'],
  ['redcell', 'Inside a red blood cell'],
  ['ldl', 'Cholesterol, caught'],
  ['misfolded', 'Four proteins gone wrong'],
  ['crawl', 'The front edge of a crawling cell'],
  ['pull', 'Where a chromosome is pulled apart'],
  ['factory', 'Where ribosomes are made'],
  ['motor', 'The motor of a bacterium’s tail'],
  ['fork', 'Where DNA is copied'],
  ['killer', 'A killer cell at work'],
  ['punch', 'Blood punches holes in a bacterium'],
  ['pdh', 'Swinging arms (PDH)'],
  ['fat', 'Making fat (FAS)'],
  ['shredder', 'Taking a protein apart (proteasome)'],
  ['clot', 'Blood clotting (fibrin)'],
  ['crispr', 'Cutting DNA (CRISPR)'],
] as const;

test('without a link it opens at the nuclear pore', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('The gate of the nucleus – Mesoscale');
  await expect(status(page)).toContainText('large molecules');
  await expect(page).toHaveURL(/#\/nucleus$/);
  await expect(page.getByRole('button', { name: 'Neon' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.sidebar .home').click();
  await expect(page.locator('.place')).toHaveCount(41);
});

test('the first page leads to a place, and back', async ({ page }) => {
  await startPage(page);
  await page.locator('.place').first().click();
  await expect(page).toHaveTitle('Inside a bacterium – Mesoscale');
  await expect(status(page)).toContainText('25 % full');
  await page.getByRole('button', { name: 'Mesoscale' }).click();
  await expect(page.getByRole('heading', { name: 'What it is like inside a cell' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveTitle('Inside a bacterium – Mesoscale');
});

for (const [id, name] of PLACES) {
  test(`${name} opens`, async ({ page }) => {
    await open(page, `#/${id}`);
    await expect(page.locator('.toolbar strong')).toHaveText(name);
    await expect(page.getByRole('heading', { name: 'Look for' })).toBeVisible();
  });
}

test('the cut is moved about rather than turned, and names what is under the pointer', async ({
  page,
}) => {
  await open(page, '#/slice');
  await expect(status(page)).toContainText('Drag to move about');
  const box = (await viewport(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 140, y, { steps: 10 });
  await page.mouse.up();
  // Still face on, and moved to the side.
  await expect(page).toHaveURL(/view=0,0,0,1,/);
  const [, written = ''] = /view=([^&]*)/.exec(page.url()) ?? [];
  expect(Number(written.split(',')[4])).toBeLessThan(-30);
  await page.mouse.move(x, y - 40);
  await expect(page.locator('.pointed')).toBeVisible();
});

test('the headings of the list open and close, and are remembered', async ({ page }) => {
  await open(page, '#/killer');
  const list = page.locator('.headings');
  // Only the heading with the place that is open.
  await expect(list.locator('.row:visible')).toHaveCount(5);
  await expect(list.locator('.row-active')).toHaveText('A killer cell at work');
  await list.getByRole('button', { name: /^Power plants/ }).click();
  await list.getByRole('button', { name: 'Inside a leaf' }).click();
  await expect(page).toHaveTitle('Inside a leaf – Mesoscale');
  await list.getByRole('button', { name: /^Viruses and defence/ }).click();
  await expect(list.locator('.row:visible')).toHaveCount(3);
  await page.reload();
  await expect(list.locator('.row:visible')).toHaveCount(3);
});

test('time runs, and stops', async ({ page }) => {
  await open(page, '#/bacterium');
  await expect(status(page)).toContainText('have passed');
  await page.getByRole('button', { name: 'Stop time' }).click();
  await expect(page.locator('.time-bar')).toContainText('Time stands still');
  const before = await status(page).textContent();
  await page.waitForTimeout(400);
  expect(await status(page).textContent()).toBe(before);
});

test('the steps of a reaction can be picked, and it goes on by itself', async ({ page }) => {
  await open(page, '#/clot');
  await expect(page.locator('.sidebar').getByRole('heading', { name: 'Biochem' })).toBeVisible();
  const steps = page.getByRole('region', { name: 'Steps of the animation' });
  await page.getByRole('button', { name: 'Stop time' }).click();
  await steps.getByRole('button').nth(1).click();
  await expect(steps).toContainText('Thrombin, in red');
  await page.getByRole('button', { name: 'Let time run' }).click();
  await expect(steps).toContainText('The middle of one rod', { timeout: 20_000 });
});

test('molecules of a reaction have name tags, which lead to their cards and can be hidden', async ({
  page,
}) => {
  await open(page, '#/pdh');
  await page.getByRole('button', { name: 'Stop time' }).click();
  await page.getByRole('button', { name: 'Step 3: The swing.' }).click();
  const tags = page.getByRole('region', { name: 'What the molecules are doing' });
  await expect(tags).toContainText('Swings to the core with its load');
  await tags.getByRole('button', { name: /^E2, the core/ }).click();
  await expect(panel(page)).toContainText('6CT0');
  await page.getByRole('button', { name: 'Hide the names' }).click();
  await expect(tags).toHaveCount(0);
  await page.getByRole('button', { name: 'Show the names' }).click();
  await expect(tags).toContainText('Swinging arm');
});

test('a place moves by itself too, with name tags and steps', async ({ page }) => {
  await open(page, '#/tracks');
  const steps = page.getByRole('region', { name: 'Steps of the animation' });
  const tags = page.getByRole('region', { name: 'What the molecules are doing' });
  await page.getByRole('button', { name: 'Stop time' }).click();
  await steps.getByRole('button').nth(1).click();
  await expect(tags).toContainText('Lets go, swings forward and lands');
  await tags.getByRole('button', { name: /^Microtubule/ }).click();
  await expect(panel(page)).toContainText('In numbers');
  await page.getByRole('button', { name: 'Let time run' }).click();
  await expect(steps).toContainText('Six steps on.', { timeout: 30_000 });
});

test('people who want less motion get a still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '#/tracks');
  await expect(page.getByRole('button', { name: 'Let time run' })).toBeVisible();
});

test('a click explains a molecule, and Escape goes back step by step', async ({ page }) => {
  await open(page, '#/bacterium');
  const box = (await viewport(page).boundingBox())!;
  await expect(async () => {
    await viewport(page).click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(panel(page)).toContainText('In numbers', { timeout: 1000 });
  }).toPass();
  await expect(panel(page)).toContainText('Protein Data Bank');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toContainText('What is this?');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'What it is like inside a cell' })).toBeVisible();
});

test('kinds are picked out and hidden, and Undo takes it back', async ({ page }) => {
  await open(page, '#/bacterium');
  const row = page.locator('.sidebar .row', { hasText: 'Transfer RNA' });
  await row.getByRole('button', { name: /^Transfer RNA/ }).click();
  await expect(row.getByRole('button', { name: /^Transfer RNA/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page).toHaveURL(/only=trna/);
  await page.getByRole('button', { name: /^Undo: pick out/ }).click();
  await expect(page).not.toHaveURL(/only=/);
  await row.getByRole('button', { name: 'Hide Transfer RNA' }).click();
  await expect(page).toHaveURL(/hide=trna/);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page).not.toHaveURL(/hide=/);
});

test('a thin crowd is measured to be faster than a full one', async ({ page }) => {
  test.slow();
  await open(page, '#/bacterium?crowd=10');
  await page.getByRole('tab', { name: 'Crowding' }).click();
  await page.getByRole('button', { name: 'Fast', exact: true }).click();
  const result = panel(page).locator('.result');
  // The first reading is the noisiest, so each is given a moment to gather more.
  const share = async () => {
    await expect(result).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(2500);
    return Number(/at (\d+) % of/.exec((await result.textContent()) ?? '')?.[1]);
  };
  const thin = await share();
  await page.getByRole('button', { name: 'Fuller' }).click();
  await expect(result).toBeHidden();
  expect(await share()).toBeLessThan(thin - 15);
  await expect(panel(page).locator('tbody tr')).toHaveCount(2);
});

for (const [name, size] of [
  ['computer', { width: 1280, height: 800 }],
  ['phone', { width: 375, height: 812 }],
] as const) {
  test(`all explanations can be scrolled to on a ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, '#/nucleus');
    const scroller = panel(page).getByRole('tabpanel');
    for (const tab of ['Intro', 'Crowding', 'Learn']) {
      await page.getByRole('tab', { name: tab }).click();
      // The last one stays until this one has loaded.
      await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
      expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0);
      await scroller.hover({ position: { x: 100, y: 100 } });
      // It can still grow while its numbers come in.
      await expect(async () => {
        await page.mouse.wheel(0, 20_000);
        await expect(scroller.locator('section').last()).toBeInViewport({ timeout: 500 });
      }).toPass({ timeout: 6000 });
    }
  });
}

test('a link opens the same place, style and crowd', async ({ page }) => {
  await open(page, '#/gene?crowd=50&style=painting');
  await expect(page.getByRole('button', { name: 'Painting' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: /Share a link/ }).click();
  await expect(page.getByLabel('Link to this view')).toHaveValue(
    /#\/gene\?crowd=50&style=painting/,
  );
});

test('the lamp and the lens are on at first, and can be put off in any style', async ({ page }) => {
  await open(page, '#/crispr?style=depth');
  await expect(page.getByRole('button', { name: 'Depth' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Drawing options' }).click();
  const lamp = page.getByRole('checkbox', { name: 'Lamp' });
  const lens = page.getByRole('checkbox', { name: 'Close-up lens' });
  await expect(lamp).toBeChecked();
  await expect(lens).toBeChecked();
  const light = page.getByRole('slider', { name: 'Light' });
  await expect(light).toHaveAttribute('aria-valuetext', 'Warm lamp');
  await light.fill('1');
  await expect(light).toHaveAttribute('aria-valuetext', 'Daylight');
  await expect(page).toHaveURL(/style=depth&daylight=100/);
  await lamp.uncheck();
  await lens.uncheck();
  await expect(light).toBeHidden();
  await expect(page).toHaveURL(/style=depth&lamp=off&lens=off/);
  // Whoever opens that address finds them off too.
  await page.reload();
  await expect(status(page)).toContainText('large molecules');
  await page.getByRole('button', { name: 'Drawing options' }).click();
  await expect(lamp).not.toBeChecked();
  await expect(lens).not.toBeChecked();
});

test('a link to nowhere says so', async ({ page }) => {
  await page.goto('/#/nowhere');
  await expect(page.getByRole('alert')).toBeVisible();
});

test('the tour goes from the first step to the last', async ({ page }) => {
  await startPage(page);
  await page.getByRole('button', { name: /^Take the tour/ }).click();
  const tour = page.getByRole('region', { name: 'Tour' });
  for (let step = 2; step <= 40; step++) {
    await tour.getByRole('button', { name: 'Next' }).click();
    await expect(tour).toContainText(`Step ${step} of 40`);
  }
  await tour.getByRole('button', { name: 'Look around' }).click();
  await expect(page.getByRole('heading', { name: 'Look for' })).toBeVisible();
});

test('a picture is saved in the size that was asked for', async ({ page }) => {
  await open(page, '#/envelope');
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: /Save a picture/ }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save the picture' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('mesoscale-envelope-neon.png');
  const bytes = readFileSync(await download.path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1920, 1080]);
});

test('the two walls say which antibiotic works on which', async ({ page }) => {
  await open(page, '#/walls');
  const rows = panel(page).locator('.medicines li');
  await expect(rows).toHaveCount(10);
  const vancomycin = rows.filter({ hasText: 'Vancomycin' });
  await expect(vancomycin).toContainText('Gram-negative: no use');
  await expect(vancomycin).toContainText('Gram-positive: works');
  const colistin = rows.filter({ hasText: 'Colistin' });
  await expect(colistin).toContainText('Gram-negative: works');
  await expect(colistin).toContainText('Gram-positive: no use');
});

test('the resistant bacterium has its ways explained, and a film', async ({ page }) => {
  await open(page, '#/resistance');
  await expect(panel(page).locator('.ways li')).toHaveCount(5);
  await expect(panel(page)).toContainText('clavulanic acid');
});

test('it works on a phone', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await startPage(page);
  await page.getByRole('button', { name: 'A mitochondrion, cut open' }).tap();
  await expect(page).toHaveTitle('A mitochondrion, cut open – Mesoscale');
  await expect(page.locator('.time-bar')).toBeVisible();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(wide).toBe(375);
  await context.close();
});

test('it opens without a network, once it was there', async ({ page, context }) => {
  await open(page, '#/nucleus');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.reload();
  await expect(status(page)).toContainText('large molecules');
  await context.setOffline(false);
});

test('without WebGPU it says so, and still explains', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  await page.goto('/#/bacterium');
  await expect(page.getByRole('alert')).toContainText('WebGPU');
  await expect(panel(page)).toContainText('A cell is not a bag of water');
});
