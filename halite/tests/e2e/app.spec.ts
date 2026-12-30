import { readFileSync } from 'node:fs';
import type { Locator } from '@playwright/test';
import { command, expect, open, panel, test, viewport } from './fixtures';

test('someone without chemistry finds salt, and is told what it is', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Intro' })).toBeVisible();
  await page.getByRole('button', { name: /^Table salt/ }).click();
  await expect(panel(page)).toContainText('One sodium for every chlorine');
  await expect(page).toHaveTitle('Salt – Halite');
});

test('the start screen finds crystals by everyday words', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Find a crystal').fill('pencil');
  await expect(page.getByRole('button', { name: /graphite/i }).first()).toBeVisible();
  await page.getByLabel('Find a crystal').fill('qqqq');
  await expect(page.getByRole('main')).toContainText(/nothing|no crystal|not found/i);
});

test('clicking an atom shows its neighbours, and Undo takes steps back', async ({ page }) => {
  await open(page, '#/salt');
  const box = (await viewport(page).boundingBox())!;
  await expect(async () => {
    await viewport(page).click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(panel(page)).toContainText(/Octahedron/, { timeout: 1000 });
  }).toPass();
  await expect(panel(page)).toContainText('2.82');
  await page.getByRole('button', { name: 'Full size' }).click();
  await expect(page.getByRole('button', { name: 'Full size' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect(page.getByRole('button', { name: 'Balls' })).toHaveAttribute('aria-pressed', 'true');
});

test('commands run, are completed, and suggest what was meant', async ({ page }) => {
  await open(page, '#/salt');
  await command(page, 'polyhedra Na');
  await expect(page.getByRole('list', { name: 'Log' })).toContainText('polyhedra Na');
  await command(page, 'polyhedar Na');
  await expect(page.getByRole('list', { name: 'Log' })).toContainText('Did you mean “polyhedra”?');
});

test('the starter tour goes from the first step to the last', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /What is a crystal/ }).click();
  const tour = page.getByRole('region', { name: /crystal/i });
  await expect(tour).toContainText('step 1 of 8');
  for (let step = 2; step <= 8; step++) {
    const answer = tour.getByRole('group', { name: 'Answers' });
    if (await answer.count()) await answer.getByRole('button').first().click();
    await tour.getByRole('button', { name: 'Next' }).click();
    await expect(tour).toContainText(`step ${step} of 8`);
  }
  await expect(tour).toContainText('Where this story ends');
});

test('the first visit gets four hints, once', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/#/salt');
  const hints = page.getByRole('region', { name: 'First steps' });
  for (let i = 0; i < 3; i++) await hints.getByRole('button', { name: 'Next' }).click();
  await hints.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await expect(page.locator('.viewport-host canvas')).toBeVisible();
  await expect(panel(page)).toContainText('NaCl');
  await expect(hints).toHaveCount(0);
  await context.close();
});

test('a peak of the X-ray pattern shows its planes', async ({ page }) => {
  await open(page, '#/salt');
  await page.getByRole('tab', { name: 'X-rays' }).click();
  const plot = panel(page)
    .getByRole('img', { name: /X-ray pattern of Salt/ })
    .first();
  await expect(plot).toHaveAccessibleName(/\(200\) at 31\.\d degrees/);
  await panel(page).getByText('All peaks as a table').click();
  await panel(page).getByRole('button', { name: '(200)' }).first().click();
  await expect(page.getByRole('button', { name: /^Undo: plane/ })).toBeVisible();
});

test('stacked layers are recognized as copper', async ({ page }) => {
  await open(page, '#/salt');
  await page.getByRole('tab', { name: 'Packing' }).click();
  await panel(page).getByRole('button', { name: 'Lay the first layer' }).click();
  await panel(page).getByRole('button', { name: 'Add B' }).click();
  await panel(page).getByRole('button', { name: 'Add C' }).click();
  await expect(panel(page)).toContainText(/cubic close packing, as in copper/);
});

test('a file from the computer opens, and stays out of links', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('A crystal file or a Halite session').setInputFiles({
    name: 'mine.cif',
    mimeType: 'chemical/x-cif',
    buffer: Buffer.from(readFileSync('library/fluorite.cif')),
  });
  await expect(panel(page)).toContainText('CaF');
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: 'Share a link' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'came from your computer, and is not in the link',
  );
});

test('a file that is no crystal says so', async ({ page }) => {
  await page.goto('/');
  await page
    .getByLabel('A crystal file or a Halite session')
    .setInputFiles({ name: 'notes.cif', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('alert')).toContainText(/CIF/);
});

test('a link brings back what was shown', async ({ page, context }) => {
  await open(page, '#/rutile');
  await command(page, 'repeat 2 2 2; polyhedra Ti');
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: 'Share a link' }).click();
  const link = await page.getByRole('dialog').getByRole('textbox').first().inputValue();
  expect(link).toContain('#s=');
  const second = await context.newPage();
  await second.goto(link);
  await expect(second.locator('.stage')).toContainText('2 × 2 × 2');
  await expect(second).toHaveTitle(/Rutile/);
});

test('a picture is saved at the chosen size', async ({ page }) => {
  await open(page, '#/quartz');
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: 'Picture or movie' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save the picture' }).click(),
  ]);
  const png = readFileSync(await download.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1600, 1200]);
});

test('everything works from the keyboard', async ({ page }) => {
  await open(page, '#/salt');
  await viewport(page).focus();
  await page.keyboard.press('s');
  await expect(page.getByRole('button', { name: 'Full size' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.keyboard.press('c');
  await expect(page.getByRole('button', { name: /^Undo/ })).toBeEnabled();
  await page.keyboard.press('Shift+?');
  await expect(page.getByRole('dialog')).toContainText('Look along a, b or c');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('every control has a name, and nothing is wider than the window', async ({ page }) => {
  await open(page, '#/magnetite');
  for (const name of ['About', 'Atoms', 'Packing', 'Planes', 'X-rays', 'Learn']) {
    await page.getByRole('tab', { name }).click();
    await expect(page.getByRole('tabpanel')).not.toBeEmpty();
    const nameless = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, textarea, [role=slider]',
        ),
      ]
        .filter(
          (e) =>
            e.offsetParent &&
            !e.textContent?.trim() &&
            !e.ariaLabel &&
            !e.title &&
            !(e as HTMLInputElement).labels?.length &&
            !e.getAttribute('aria-labelledby'),
        )
        .map((e) => e.outerHTML.slice(0, 160)),
    );
    expect(nameless, name).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1280,
    );
  }
});

test('works without a network after the first visit', async ({ page, context }) => {
  await open(page, '#/salt');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('/#/perovskite');
  await page.reload();
  await expect(page).toHaveTitle(/Strontium titanate/);
  await expect(page.locator('.viewport-host canvas')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('the gallery, the panel and a tour fit', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^Table salt/ }).tap();
    await expect(panel(page)).toContainText('NaCl');
    await page.getByRole('tab', { name: 'Learn' }).tap();
    await panel(page)
      .getByRole('button', { name: /What is a crystal/ })
      .tap();
    await expect(panel(page)).toContainText('step 1 of 8');
    await panel(page).getByRole('button', { name: 'Next' }).tap();
    await expect(panel(page)).toContainText('step 2 of 8');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
});

test('the right-click menu acts on what is under the pointer', async ({ page }) => {
  await open(page, '#/salt');
  const box = (await viewport(page).boundingBox())!;
  const menu = page.getByRole('menu', { name: 'What to do here' });
  await expect(async () => {
    await viewport(page).click({
      button: 'right',
      position: { x: box.width / 2, y: box.height / 2 },
    });
    await expect(menu.getByRole('menuitem', { name: /^Hide all/ })).toBeVisible({ timeout: 800 });
  }).toPass();
  await menu.getByRole('menuitem', { name: 'Only this and its neighbours' }).click();
  await expect(page.getByRole('button', { name: /^Undo: isolate/ })).toBeVisible();
  await viewport(page).click({ button: 'right', position: { x: 20, y: box.height / 2 } });
  await menu.getByRole('menuitem', { name: 'Hide the unit cell' }).click();
  await expect(page.getByRole('button', { name: /^Undo: cell off/ })).toBeVisible();
});

test('a teacher makes a lesson, and a student answers it from the link', async ({
  page,
  context,
}) => {
  await open(page, '#/salt');
  await page.getByRole('tab', { name: 'Learn' }).click();
  await panel(page).getByRole('button', { name: 'Lesson' }).click();
  await panel(page).getByRole('button', { name: 'Start one' }).click();
  await panel(page).getByLabel('Title').fill('Salt, close up');
  await panel(page).getByLabel('Title').press('Tab');
  await panel(page).getByLabel('A question', { exact: true }).fill('How many neighbours?');
  await panel(page)
    .getByLabel(/^Its answer/)
    .fill('6');
  await panel(page).getByRole('button', { name: 'Add the question' }).click();
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: 'Share a link' }).click();
  const link = await page.getByRole('dialog').getByRole('textbox').first().inputValue();
  const student = await context.newPage();
  await student.goto(link);
  await expect(panel(student)).toContainText('Salt, close up');
  const answer = panel(student).getByLabel(/How many neighbours/);
  await answer.fill('8');
  await panel(student).getByRole('button', { name: 'Check my answers' }).click();
  await expect(panel(student)).toContainText('Not yet.');
  await answer.fill('6');
  await panel(student).getByRole('button', { name: 'Check my answers' }).click();
  await expect(panel(student)).toContainText('Right.');
  await student.reload();
  await expect(answer).toHaveValue('6');
});

test('a movie of one turn is recorded', async ({ page }) => {
  test.slow();
  await open(page, '#/salt');
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: 'Picture or movie' }).click();
  await page.getByRole('dialog').getByLabel('Size').selectOption({ index: 0 });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 80_000 }),
    page.getByRole('button', { name: 'Record' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
  expect(readFileSync(await download.path()).length).toBeGreaterThan(50_000);
  await download.saveAs('test-results/turn.' + download.suggestedFilename().split('.').pop());
});

test('crystals opened lately are at the top of the start screen', async ({ page }) => {
  await open(page, '#/quartz');
  await expect(panel(page)).toContainText('SiO');
  await page.goto('/?again');
  await expect(page.getByRole('heading', { name: 'Where you were' })).toBeVisible();
});

test('says whether the ions fit, and where a crystal splits', async ({ page }) => {
  await open(page, '#/salt');
  await panel(page).getByRole('tab', { name: 'Atoms' }).click();
  await panel(page).getByText('Do the ions fit their places?').click();
  await expect(panel(page).getByRole('row', { name: 'Na 1 0.98 0 %' })).toBeVisible();
  await panel(page).getByRole('tab', { name: 'Planes' }).click();
  await expect(panel(page).getByRole('heading', { name: 'Where it splits' })).toBeVisible();
  await panel(page).getByRole('button', { name: '(100)', exact: true }).first().click();
  await expect(panel(page)).toContainText('Where (100) comes from');
});

test('saves a model to print and gives code for a course page', async ({ page }) => {
  await open(page, '#/salt');
  await page.getByRole('button', { name: 'Share and save' }).click();
  await page.getByRole('menuitem', { name: 'Save for later' }).click();
  const dialog = page.getByRole('dialog');
  const saved = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Save as STL' }).click();
  expect((await saved).suggestedFilename()).toBe('salt.stl');
  await expect(dialog).toContainText('Saved: 27 atoms, 80 × 80 × 80 mm.');
  const code = await dialog.getByLabel('HTML for a course page').inputValue();
  const address = /src="([^"]+)"/.exec(code)![1]!;
  await page.goto(address);
  await expect(viewport(page)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open in Halite' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share and save' })).toHaveCount(0);
});

test('one atom can be swapped or taken out, and mended again', async ({ page }) => {
  await open(page, '#/silicon');
  await command(page, 'select 3@0:0:0');
  await panel(page).getByRole('tab', { name: 'Atoms' }).click();
  await panel(page).getByText('Make a mistake here').click();
  await panel(page).getByLabel('The atom here').selectOption('P');
  await expect(page.getByRole('list', { name: 'What the colours mean' })).toContainText(
    'Phosphorus',
  );
  await expect(panel(page)).toContainText('Phosphorus is in the place of silicon.');
  await panel(page).getByRole('button', { name: 'Take it out' }).click();
  await expect(panel(page)).toContainText('One silicon is missing.');
  await panel(page).getByRole('button', { name: 'Mend the crystal' }).click();
  await expect(panel(page)).not.toContainText('missing');
});

test('shapes a grain and draws its symmetry', async ({ page }) => {
  await open(page, '#/gold');
  await command(page, 'grain bonds');
  await panel(page).getByRole('tab', { name: 'About' }).click();
  await expect(panel(page).getByLabel('Speed of {111}')).toHaveAttribute('aria-valuetext', '78 %');
  await panel(page).getByLabel('Speed of {100}').fill('0.5');
  await expect(panel(page).getByLabel('Speed of {111}')).toHaveAttribute('aria-valuetext', 'gone');
  await panel(page).getByLabel('Quarter turns').check();
  await expect(panel(page)).toContainText('Drawn are those nearest to the middle');
});

test('lays a measured pattern over the calculated one', async ({ page }) => {
  await open(page, '#/salt');
  await panel(page).getByRole('tab', { name: 'X-rays' }).click();
  const text = Array.from({ length: 1600 }, (_, i) => {
    const angle = 10 + i * 0.05;
    const at = (peak: number) => 900 * Math.exp(-(((angle - peak) / 0.12) ** 2));
    return `${angle.toFixed(2)} ${(20 + at(31.7) + at(45.45) + at(38)).toFixed(0)}`;
  }).join('\n');
  await panel(page)
    .getByLabel('A measured pattern')
    .setInputFiles({ name: 'mine.xy', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await expect(panel(page)).toContainText('Measured: mine.xy');
  await expect(panel(page)).toContainText('One peak of the measurement isn’t from this crystal');
  await expect(panel(page)).toContainText('38.0°');
  await panel(page).getByRole('button', { name: 'Remove the measurement' }).click();
  await expect(panel(page)).not.toContainText('mine.xy');
});

test('shows how atoms shake, where that is known', async ({ page }) => {
  await open(page, '#/quartz');
  await page.getByRole('button', { name: 'Shaking' }).click();
  await expect(page.getByRole('button', { name: 'Shaking' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await command(page, 'select 0@0:0:0');
  await panel(page).getByRole('tab', { name: 'Atoms' }).click();
  await expect(panel(page)).toContainText('It shakes by about');
  await expect(panel(page)).toContainText('3a');
  await open(page, '#/salt');
  await expect(page.getByRole('button', { name: 'Balls' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Shaking' })).toHaveCount(0);
});

test('slides a stack of layers, and names the fault', async ({ page }) => {
  await open(page, '#/copper');
  await command(page, 'stack ABCABC');
  await panel(page).getByRole('tab', { name: 'Packing' }).click();
  await panel(page).getByRole('button', { name: 'Slide the upper half' }).click();
  await expect(panel(page)).toContainText('a stacking fault');
  await command(page, 'stack ABCABCBACB');
  await expect(panel(page)).toContainText('are called twins');
});

test('glass has no planes, and one broad hump', async ({ page }) => {
  await open(page, '#/glass');
  await expect(panel(page)).toContainText(/no unit cell|doesn’t repeat|no pattern/i);
  await panel(page).getByRole('tab', { name: 'X-rays' }).click();
  await expect(panel(page)).toContainText(/hump/);
  await command(page, 'plane 1 1 1');
  await expect(page.getByRole('list', { name: 'Log' })).toContainText(/no planes/);
});

test('goes to the reciprocal lattice and back', async ({ page }) => {
  await open(page, '#/salt');
  await command(page, 'reciprocal turn 16');
  await panel(page).getByRole('tab', { name: 'X-rays' }).click();
  await expect(page.getByRole('list', { name: 'What the colours mean' })).not.toContainText(
    'Sodium',
  );
  await page.getByRole('button', { name: 'Back to the atoms' }).click();
  await expect(page.getByRole('list', { name: 'What the colours mean' })).toContainText('Sodium');
});

test('an iron atom leads to the same metal in a protein', async ({ page }) => {
  await open(page, '#/rust');
  await command(page, 'select 0@0:0:0');
  await panel(page).getByRole('tab', { name: 'Atoms' }).click();
  await panel(page).getByText('Iron in living things').click();
  await expect(panel(page).getByRole('link', { name: /myoglobin in Heme/ })).toHaveAttribute(
    'href',
    'https://heme-3mu.pages.dev/#/1a6m',
  );
});

test('opens a VESTA file', async ({ page }) => {
  await page.goto('/');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'mine.vesta',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        '#VESTA_FORMAT_VERSION 3.5.4\n\nCRYSTAL\n\nTITLE\nCaesium chloride\n\nGROUP\n1 1 P 1\nSYMOP\n 0 0 0  1 0 0  0 1 0  0 0 1  1\n -1.0 -1.0 -1.0  0 0 0  0 0 0  0 0 0\nCELLP\n  4.12 4.12 4.12 90 90 90\n  0 0 0 0 0 0\nSTRUC\n  1 Cs Cs1 1.0 0 0 0 1a 1\n      0 0 0 0\n  2 Cl Cl1 1.0 0.5 0.5 0.5 1a 1\n      0 0 0 0\n  0 0 0 0 0 0 0\n',
      ),
    });
  await expect(panel(page)).toContainText('CsCl');
});

test('draws a picture for each eye, and atoms can be clicked in both', async ({ page }) => {
  await open(page, '#/salt');
  await command(page, 'set stereo parallel');
  await expect(page.getByText('Look through the screen')).toBeVisible();
  const canvas = page.locator('.viewport-host canvas');
  await expect(async () => {
    expect((await canvas.boundingBox())!.width).toBeLessThanOrEqual(470);
  }).toPass();
  const { width, height } = (await canvas.boundingBox())!;
  for (const x of [0.25, 0.75]) {
    await command(page, 'select none');
    await expect(async () => {
      await canvas.click({ position: { x: x * width, y: height / 2 } });
      await expect(page.getByRole('contentinfo').or(page.locator('.status-bar'))).toContainText(
        'Selected',
        { timeout: 1000 },
      );
    }).toPass();
  }
  await page.getByRole('button', { name: 'Back to one picture' }).click();
  await expect(page.getByText('Look through the screen')).toHaveCount(0);
});

test('the name at the top left leads to the main page', async ({ page }) => {
  await open(page, '#/salt');
  await command(page, 'repeat 2 2 2');
  const home = page.getByRole('button', { name: 'Halite', exact: true });
  await home.click();
  await expect(page.getByRole('heading', { name: 'Intro' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.getByRole('button', { name: 'Go on where I was' }).click();
  await expect(page.getByText('2 × 2 × 2 cells')).toBeVisible();
  // Also out of a tour.
  await command(page, 'tour glass');
  await expect(page.getByText('Two clear solids')).toBeVisible();
  await home.click();
  await expect(page.getByRole('heading', { name: 'Intro' })).toBeVisible();
});

test('the + opens a large window, with its × close to the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '#/salt');
  const plus = page.getByRole('button', { name: 'Open a crystal' }).first();
  await plus.click();
  const dialog = page.getByRole('dialog', { name: 'Open a crystal' });
  await expect(dialog).toBeVisible();
  const from = (await plus.boundingBox())!;
  const to = (await dialog.getByRole('button', { name: 'Close' }).boundingBox())!;
  expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(60);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Open a crystal' }).first().click();
  await dialog.getByRole('button', { name: /^Beach sand/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveTitle('Quartz – Halite');
});

for (const [name, size] of [
  ['computer', { width: 1280, height: 800 }],
  ['phone', { width: 375, height: 812 }],
] as const) {
  test(`all explanations can be scrolled to on a ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, '#/salt');
    const scroller = panel(page).getByRole('tabpanel');
    for (const tab of ['About', 'Atoms', 'Packing', 'X-rays', 'Learn']) {
      await page.getByRole('tab', { name: tab }).click();
      expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0);
      await scroller.hover({ position: { x: 100, y: 100 } });
      await page.mouse.wheel(0, 20_000);
      await expect(scroller.locator('section').last()).toBeInViewport();
    }
  });
}

test('the lamp and the lens are on, and a link keeps them off', async ({ page }) => {
  await open(page, '#/salt');
  await page.getByRole('button', { name: 'Drawing options' }).click();
  const [lamp, lens] = ['Lamp', 'Close-up lens'].map((name) =>
    page.getByRole('checkbox', { name, exact: true }),
  ) as [Locator, Locator];
  await expect(lamp).toBeChecked();
  await expect(lens).toBeChecked();
  await expect(page.getByRole('slider', { name: 'Its light' })).toBeVisible();
  await lamp.click();
  await lens.click();
  await expect(page.getByRole('slider', { name: 'Its light' })).toBeHidden();
  await page.waitForTimeout(1000);
  const last = await page.evaluate(() => localStorage.getItem('halite.last'));
  expect(last).toContain('set lamp off');
  expect(last).toContain('set lens off');
});
