import { expect, type Page, test as base } from '@playwright/test';

/** A page that fails the test when anything goes wrong in it. */
const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    await use(page);
    expect(problems).toEqual([]);
  },
});

const open = async (page: Page, where = './') => {
  await page.goto(where);
  await expect(page.getByRole('slider', { name: 'Peel' })).toBeVisible();
};

/** The part of a picture that isn’t its background, or the part of it that is red. */
const lit = async (page: Page, what: string, redder = 0) => {
  const png = await page.locator(what).screenshot();
  return page.evaluate(
    async ({ data, redder }) => {
      const image = await createImageBitmap(await (await fetch(data)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
      let n = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (
          redder
            ? pixels[i]! > pixels[i + 1]! + redder
            : pixels[i]! + pixels[i + 1]! + pixels[i + 2]! > 150
        )
          n++;
      return n / (pixels.length / 4);
    },
    { data: `data:image/png;base64,${png.toString('base64')}`, redder },
  );
};

test('shows the body, and less of it with each layer', async ({ page }) => {
  await open(page);
  const whole = await lit(page, '.viewport canvas');
  expect(whole).toBeGreaterThan(0.1);
  await page.getByRole('slider', { name: 'Peel' }).fill('8');
  await expect(page.locator('.toolbar-title')).toContainText('Bones off');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeLessThan(whole / 2);
  await expect(page).toHaveURL(/peel=8/);
});

test('a click on the heart says what it is', async ({ page }) => {
  await open(page, './#/?peel=3');
  const box = (await page.locator('.viewport canvas').boundingBox())!;
  // The heart lies in the upper middle, once ribs and lungs are gone.
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.48);
  await expect(page.locator('.side-panel h2')).toHaveText(/Heart/);
  await expect(page).toHaveTitle('Heart – Tomo');
  await expect(page).toHaveURL(/part=heart/);
});

test('the list shows, hides and explains', async ({ page }) => {
  await open(page, './#/?peel=2');
  await page.getByRole('button', { name: 'Ribs', exact: true }).click();
  await expect(page.locator('.side-panel h2')).toHaveText(/Ribs/);
  await expect(page.getByRole('button', { name: 'Show: Ribs', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.locator('.chip', { hasText: 'Second rib, left' }).click();
  await expect(page.locator('.side-panel h2')).toHaveText(/Second rib, left/);
  const chips = await page.locator('.chip').allTextContents();
  expect(chips.slice(1, 4)).toEqual(['First rib, left', 'Second rib, left', 'Third rib, left']);
  await page.getByRole('button', { name: 'Hide', exact: true }).last().click();
  await expect(page.locator('.side-panel h2')).toHaveText('Pick a part');
});

test('the cut shows the scan, and a click on it names the part', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Cut', exact: true }).click();
  await expect(page.getByText('Her left')).toBeVisible();
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.03);
  // The middle of the heart, on a picture of 290 by 226 points that fills its box as far as it can.
  const { width, height } = (await page.locator('.slice').boundingBox())!;
  const scale = Math.min(width / 290, height / 226);
  await page.locator('.slice').click({
    position: { x: width / 2 + (158 - 145) * scale, y: height / 2 + (95 - 113) * scale },
  });
  await expect(page.locator('.side-panel h2')).toHaveText(/Heart/);
  await expect(page.locator('.slice-under')).toContainText('HU');
  await page.getByRole('button', { name: 'Lungs', exact: true }).last().click();
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.2);
  await page.getByRole('slider', { name: 'Where the cut is' }).fill('100');
  await expect(page).toHaveURL(/cut=top-100/);
  await page.getByRole('button', { name: 'End the cut' }).first().click();
  await expect(page.locator('.slice-pane')).toHaveCount(0);
});

test('a link opens the same cut again, and all slices add up to an X-ray picture', async ({
  page,
}) => {
  await open(page, './#/?cut=front-120&light=bone');
  // Her front is cut away, so what is left of her in 3D is mostly the grey slice.
  await expect(page.getByText('Her left')).toBeVisible();
  expect(await lit(page, '.viewport canvas', 50)).toBeLessThan(0.03);
  await expect(page.getByRole('button', { name: 'Front', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('Her left')).toBeVisible();
  await page.getByRole('button', { name: 'Add up all slices' }).click();
  await expect(page.locator('.slice-under')).toHaveText('All slices added up');
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.2);
});

test('the tour goes from start to end', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /Take the tour/ }).click();
  for (let step = 1; step < 9; step++) {
    await expect(page.getByText(`Step ${step} of 9`)).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await page.getByRole('button', { name: 'Look around' }).click();
  await expect(page.getByText('A real body, from a scan')).toBeVisible();
});

test('works with the keyboard alone', async ({ page }) => {
  await open(page);
  await page.keyboard.press(']');
  await expect(page.locator('.toolbar-title')).toContainText('Muscles off');
  await page.keyboard.press('p');
  await expect(page).toHaveURL(/apart=100/);
  await page.keyboard.press('2');
  await expect(page.locator('.slice-pane')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.slice-pane')).toHaveCount(0);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toContainText('Peel one layer');
});

test('says so when the body can’t be loaded, and tries again', async ({ browser }) => {
  const page = await browser.newPage();
  let isBroken = true;
  await page.route('**/scan/body.bin', (route) => (isBroken ? route.abort() : route.continue()));
  await page.goto('./');
  await expect(page.getByRole('alert')).toContainText('didn’t load');
  isBroken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('slider', { name: 'Peel' })).toBeVisible();
  await page.close();
});

test('opens the brain, and goes back to the torso', async ({ page }) => {
  await open(page);
  const which = page.getByRole('group', { name: 'Which scan' });
  await which.getByRole('button', { name: 'Brain' }).click();
  await expect(page.getByText('A real brain, from a scan')).toBeVisible();
  await expect(page).toHaveURL(/scan=brain/);
  await expect(page.getByRole('slider', { name: 'Peel' })).toHaveAttribute('max', '7');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.2);
  await page.getByRole('button', { name: 'Hippocampus', exact: true }).click();
  await expect(page.locator('.side-panel h2')).toHaveText(/Hippocampus/);
  await expect(page.locator('.side-panel')).not.toContainText('HU');
  await which.getByRole('button', { name: 'Torso' }).click();
  await expect(page.getByText('A real body, from a scan')).toBeVisible();
  await expect(page).not.toHaveURL(/scan=|part=/);
  await expect(page.getByRole('slider', { name: 'Peel' })).toHaveAttribute('max', '8');
});

test('cuts the brain, and names what is on the slice', async ({ page }) => {
  await open(page, './#/?scan=brain&cut=front-196');
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.2);
  const { width, height } = (await page.locator('.slice').boundingBox())!;
  const scale = Math.min(width / 287, height / 308);
  // White matter of the left half, above the ventricle.
  await page.locator('.slice').click({
    position: { x: width / 2 + 45 * scale, y: height / 2 - 45 * scale },
  });
  await expect(page.locator('.side-panel h2')).toHaveText(/White matter/);
  await expect(page.getByRole('button', { name: 'Add up all slices' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Fibres', exact: true }).last().click();
  await expect(page).toHaveURL(/light=fibres/);
});

test('lights up the nerve fibres, and names one', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, './#/?scan=brain');
  const button = page.getByRole('button', { name: 'Nerve fibres', exact: true });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/fibres=on/);
  // A click in the middle hits some bundle.
  const box = (await page.locator('.viewport-host').boundingBox())!;
  const note = page.locator('.hover-note');
  await expect(async () => {
    await page.mouse.move(box.x + box.width / 2 + Math.random() * 6, box.y + box.height * 0.42);
    await expect(note).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.42);
  await expect(page.getByRole('heading', { name: 'From 39 other brains' })).toBeVisible();
  await expect(page.getByText('Threads drawn')).toBeVisible();

  const parts = page.getByRole('navigation', { name: 'Parts' });
  await parts.getByRole('button', { name: 'Fornix', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fornix' })).toBeVisible();
  await expect(page).toHaveURL(/part=path-fornix/);

  // Pulling apart is for the solid parts, so the light goes out.
  await page.getByRole('slider', { name: 'Pull apart' }).fill('60');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  // A bundle from the list lights up alone.
  await parts.getByRole('button', { name: 'Show: Hook' }).click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(parts.getByRole('button', { name: 'Show: Hook' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(parts.getByRole('button', { name: 'Show: Fornix' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await button.click();
  await expect(page).not.toHaveURL(/fibres/);
  // The torso has none.
  await page
    .getByRole('group', { name: 'Which scan' })
    .getByRole('button', { name: 'Torso' })
    .click();
  await expect(button).toBeHidden();
});

test('shows one person’s own fibres, by direction and by bundle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, './');
  await page
    .getByRole('group', { name: 'Which scan' })
    .getByRole('button', { name: 'Fibres' })
    .click();
  await expect(page).toHaveURL(/scan=fibres$/);
  const button = page.getByRole('button', { name: 'Nerve fibres', exact: true });
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.2);
  const colours = page.getByRole('list', { name: 'What the colours mean' });
  await expect(colours.getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: 'Colour by bundle' }).click();
  await expect(page).toHaveURL(/by=bundle/);
  await expect(colours).toBeHidden();
  await page.getByRole('button', { name: 'Colour by direction' }).click();
  await expect(colours).toBeVisible();

  const parts = page.getByRole('navigation', { name: 'Parts' });
  await parts.getByRole('button', { name: 'Arch', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Measured in this person' })).toBeVisible();
  await expect(page.getByText(/of 1,365 that were computed/)).toBeVisible();

  // Without the light, the brain is solid.
  await button.click();
  await expect(page).toHaveURL(/fibres=off/);
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed', 'false');

  // The two brains keep their fibres apart.
  await page
    .getByRole('group', { name: 'Which scan' })
    .getByRole('button', { name: 'Brain' })
    .click();
  await button.click();
  await parts.getByRole('button', { name: 'Fornix', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'From 39 other brains' })).toBeVisible();
  await expect(colours).toBeHidden();
  await expect(page.getByRole('button', { name: 'Where fibres cross' })).toBeHidden();
});

test('shows where fibres cross, with both answers', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, './#/?scan=fibres');
  await page.getByRole('button', { name: 'Where fibres cross' }).click();
  const answers = page.getByRole('group', { name: 'What each spot shows' });
  await expect(answers.getByRole('button', { name: 'One direction' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page).toHaveURL(/spots=one/);
  const box = (await page.locator('.viewport-host').boundingBox())!;
  const note = page.locator('.hover-note');
  const point = async (text: RegExp) =>
    expect(async () => {
      await page.mouse.move(
        box.x + box.width * (0.45 + 0.1 * Math.random()),
        box.y + box.height * 0.45,
      );
      await expect(note).toHaveText(text, { timeout: 500 });
    }).toPass();
  await point(/^(One|No clear) direction, order 0\.\d\d$/);
  await answers.getByRole('button', { name: 'All directions' }).click();
  await expect(page).toHaveURL(/spots=all/);
  await point(/^(Two|Three|Four) directions( or more)?, order 0\.\d\d$/);
  // A click on a spot picks nothing, and a cut is another picture.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.45);
  await expect(page).toHaveURL(/spots=all/);
  await page.getByRole('button', { name: 'Cut', exact: true }).click();
  await expect(answers).toBeHidden();
  await expect(page.getByText('Their left')).toBeVisible();
  await page.getByRole('button', { name: 'Directions', exact: true }).click();
  await expect.poll(() => lit(page, '.slice', 40)).toBeGreaterThan(0.02);
  await page.keyboard.press('x');
  await expect(answers).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(answers).toBeHidden();
  await expect(page.getByRole('button', { name: 'Nerve fibres', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('says so when the crossings can’t be loaded, and tries again', async ({ browser }) => {
  const page = await browser.newPage();
  await page.route('**/crossings.bin', (route) => route.abort());
  await open(page, './#/?scan=fibres&spots=all');
  const again = page.getByRole('button', { name: 'It didn’t load. Try again' });
  await expect(again).toBeVisible();
  await page.unroute('**/crossings.bin');
  await again.click();
  await expect(again).toBeHidden();
  await page.close();
});

test('says so when the fibres can’t be loaded, and tries again', async ({ browser }) => {
  const page = await browser.newPage();
  await page.route('**/fibres.bin', (route) => route.abort());
  await open(page, './#/?scan=brain&fibres=on');
  const again = page.getByRole('button', { name: 'The fibres didn’t load. Try again' });
  await expect(again).toBeVisible();
  await page.unroute('**/fibres.bin');
  await again.click();
  await expect(page.getByRole('button', { name: 'Nerve fibres', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.close();
});

test('the blur can be turned off, and stays off', async ({ page }) => {
  await open(page, './#/?scan=brain');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Everything sharp' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Blur what is out of focus' })).toBeVisible();
});

test('the light gets warmer, and stays so', async ({ page }) => {
  await open(page, './#/?scan=spine');
  const light = page.getByRole('slider', { name: 'How warm the light is' });
  await expect(light).toHaveAttribute('aria-valuetext', 'Usual');
  await light.fill('2800');
  await expect(light).toHaveAttribute('aria-valuetext', 'Candlelight');
  await page.reload();
  await expect(light).toHaveValue('2800');
});

test('opens the spine, and takes one vertebra to pieces', async ({ page }) => {
  await open(page, './#/?scan=spine');
  await expect(page).toHaveTitle('Spine – Tomo');
  const whole = await lit(page, '.viewport canvas');
  await page.getByRole('button', { name: 'L3', exact: true }).click();
  await expect(page.locator('.toolbar-title')).toContainText('Vertebra L3');
  await expect(page).toHaveURL(/bone=L3/);
  await expect.poll(() => lit(page, '.viewport canvas')).not.toBeCloseTo(whole, 3);
  await page.getByRole('slider', { name: 'Pull apart' }).fill('80');
  // A family that this vertebra has stays with it. One that it hasn’t brings all of them back.
  await page.getByRole('button', { name: 'Rear projections', exact: true }).click();
  await expect(page.locator('.side-panel h2')).toHaveText(/Rear projections/);
  await expect(page).toHaveURL(/bone=L3/);
  await page.getByRole('button', { name: 'Discs', exact: true }).click();
  await expect(page).not.toHaveURL(/bone=/);
});

test('cuts the spine, and names what is on the slice', async ({ page }) => {
  await open(page, './#/?scan=spine&cut=side-88&light=nerves');
  await expect(page.getByText('Front', { exact: true }).last()).toBeVisible();
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.1);
  const box = (await page.locator('.slice-pane canvas').boundingBox())!;
  const names = new Set<string>();
  for (let i = 1; i < 30; i++) {
    await page.mouse.move(box.x + (box.width * i) / 30, box.y + box.height * 0.42);
    names.add(
      (await page.locator('.slice-pane').innerText()).match(/(Body|Disc|Liquid|Rear)[^\n]*/)?.[0] ??
        '',
    );
  }
  expect([...names].join()).toMatch(/Body of L|Disc below L/);
  expect([...names].join()).toMatch(/Liquid in the canal/);
});

test('shows two pairs of lungs side by side, and says that it is no diagnosis', async ({
  page,
}) => {
  await open(page, './#/?scan=airways');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.2);
  await expect(page.getByText('Not a diagnosis. This page was made by AI.')).toBeVisible();
  await expect(page.getByRole('note')).toContainText('No doctor has checked');
  const [clear, ill] = await Promise.all(
    ['Clearer lungs', 'Ill lungs'].map((name) =>
      page.locator('.scene-labels').getByText(name).boundingBox(),
    ),
  );
  expect(clear!.x + clear!.width).toBeLessThan(ill!.x);
  await page.getByRole('button', { name: 'Cloudy patches', exact: true }).click();
  const row = page.getByRole('row', { name: /Volume/ });
  await expect(row.getByRole('cell')).toHaveText(['1.3 ml', '169 ml']);
  await page.goto('about:blank');
  await open(page, './#/?scan=airways&cut=front-98');
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.1);
  await expect(page.locator('.slice-pane').getByText('Clearer lungs')).toBeVisible();
});

test('a link opens the picture turned as it was, and not once it is put back', async ({ page }) => {
  const seen = () => page.evaluate(() => window.location.hash);
  let loads = 0;
  page.on('request', (request) => {
    if (request.url().includes('spine/body.bin')) loads++;
  });
  await open(page, './#/?scan=spine&view=120.5_12.5_19.5&at=0_-0.5_0');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.01);
  await page.waitForTimeout(500);
  expect(await seen()).toContain('view=120.5_12.5_19.5&at=0_-0.5_0');
  expect(loads).toBe(1);
  const box = (await page.locator('.viewport canvas').first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(seen).not.toContain('view=120.5_');
  expect(await seen()).toContain('view=');
  // Another scan starts from its own first view.
  await page
    .getByRole('group', { name: 'Which scan' })
    .getByRole('button', { name: 'Brain' })
    .click();
  await expect.poll(seen).toMatch(/scan=brain$/);
  // A link that is followed while the page is open, to a scan that was open before.
  await page.evaluate(() => {
    window.location.hash = '#/?scan=spine&view=-60_5_22';
  });
  await expect(page).toHaveTitle('Spine – Tomo');
  await page.waitForTimeout(600);
  expect(await seen()).toContain('view=-60_5_22');
});

test('shows the arteries, and lets the blood run', async ({ page }) => {
  await open(page, './#/?scan=arteries');
  await expect(page).toHaveTitle('Arteries – Tomo');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'Middle pair', exact: true }).click();
  await expect(page.locator('.side-panel')).toContainText('All branches together');
  await page.getByRole('button', { name: 'Blood flow' }).click();
  await expect(page).toHaveURL(/fibres=on/);
  await page.getByRole('button', { name: 'Blood from the back', exact: true }).click();
  await expect(page.locator('.side-panel')).toContainText('branches could be followed');
  await open(page, './#/?scan=arteries&cut=top-103');
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.1);
});

test('shows the nerve roots, and how much of one was filled in', async ({ page }) => {
  await open(page, './#/?scan=roots');
  await expect(page).toHaveTitle('Roots – Tomo');
  await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'S2', exact: true }).click();
  await expect(page.locator('.side-panel')).toContainText('Filled in here');
  await page.locator('.chip', { hasText: 'S2, left' }).click();
  await expect(page).toHaveURL(/part=roots_S2_left/);
});

test('the heart beats, stops, and can be gone through by hand', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  await page
    .getByRole('group', { name: 'Which scan' })
    .getByRole('button', { name: 'Heart' })
    .click();
  await expect(page.getByText('A living heart, from a scan')).toBeVisible();
  const moment = page.getByRole('slider', { name: 'Moment of the beat' });
  const seen = new Set<string>();
  await expect.poll(async () => seen.add(await moment.inputValue()).size).toBeGreaterThan(4);
  await page.getByRole('button', { name: 'Stop the heart' }).click();
  await expect(page).toHaveURL(/still=\d+/);
  const stopped = await moment.inputValue();
  await page.waitForTimeout(400);
  expect(await moment.inputValue()).toBe(stopped);
  // Emptied, the left pump covers less of the picture.
  await page.getByRole('button', { name: 'Left pumping room', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Fade everything else' }).check();
  await moment.fill('0');
  await page.waitForTimeout(900);
  const full = await lit(page, '.viewport canvas', 130);
  await moment.fill('10');
  await expect(page.locator('.fill figcaption')).toContainText('Now: 34 ml');
  await expect.poll(() => lit(page, '.viewport canvas', 130)).toBeLessThan(0.8 * full);
  await page.locator('.side-panel h2').click();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Stop the heart' })).toBeVisible();
  await expect(page).not.toHaveURL(/still=/);
});

test('cuts the heart where slices were taken, and names what is on the film', async ({ page }) => {
  await open(page, './#/?scan=heart&cut=top-4&still=0');
  await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.2);
  await expect(page.getByRole('slider', { name: 'Where the cut is' })).toHaveAttribute('max', '11');
  const { width, height } = (await page.locator('.slice').boundingBox())!;
  const scale = Math.min(width, height) / 144;
  await page.locator('.slice').click({
    position: { x: width / 2 + 27 * scale, y: height / 2 + 14 * scale },
  });
  await expect(page.locator('.side-panel h2')).toHaveText(/Left/);
  await page.getByRole('button', { name: 'Four rooms' }).click();
  await expect(page.getByRole('slider', { name: 'Where the cut is' })).toHaveAttribute('max', '6');
  await page.getByRole('button', { name: 'Let it beat' }).click();
  const film = () => page.locator('.slice').evaluate((one: HTMLCanvasElement) => one.toDataURL());
  const before = await film();
  await expect.poll(film).not.toBe(before);
});

test('the heart stands still for those who want less motion, until they start it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, './#/?scan=heart');
  await page.getByRole('button', { name: 'Let it beat' }).click();
  await expect(page.getByRole('button', { name: 'Stop the heart' })).toBeVisible();
  const moment = page.getByRole('slider', { name: 'Moment of the beat' });
  const seen = new Set<string>();
  await expect.poll(async () => seen.add(await moment.inputValue()).size).toBeGreaterThan(3);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('nothing sticks out, also with the cut open', async ({ page }) => {
    await open(page);
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await wide()).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Cut', exact: true }).click();
    await expect(page.getByText('Her left')).toBeVisible();
    expect(await wide()).toBeLessThanOrEqual(390);
    const picture = (await page.locator('.slice').boundingBox())!;
    expect(picture.height).toBeGreaterThan(90);
  });
  test('the brain fits too', async ({ page }) => {
    await open(page, './#/?scan=brain');
    await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
  test('the fibres fit too, also where they cross', async ({ page }) => {
    await open(page, './#/?scan=fibres');
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth);
    await expect.poll(() => lit(page, '.viewport canvas')).toBeGreaterThan(0.2);
    expect(await wide()).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Where fibres cross' }).click();
    const bar = (await page.locator('.spot-bar').boundingBox())!;
    expect(bar.x).toBeGreaterThanOrEqual(0);
    expect(bar.x + bar.width).toBeLessThanOrEqual(390);
  });
  test('spine and roots fit too, also with the cut open', async ({ page }) => {
    for (const link of [
      'scan=spine',
      'scan=roots',
      'scan=spine&cut=top-254',
      'scan=roots&cut=top-557',
      'scan=airways',
      'scan=airways&cut=front-98',
      'scan=arteries&fibres=on',
      'scan=arteries&cut=top-103',
    ]) {
      await page.goto('about:blank');
      await open(page, `./#/?${link}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        await page.evaluate(() => window.innerWidth),
      );
    }
  });

  test('the heart fits too, also with the cut open', async ({ page }) => {
    await open(page, './#/?scan=heart&cut=front-2');
    await expect.poll(() => lit(page, '.slice')).toBeGreaterThan(0.2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    const bar = (await page.locator('.beat-bar').boundingBox())!;
    expect(bar.x).toBeGreaterThanOrEqual(0);
    expect(bar.x + bar.width).toBeLessThanOrEqual(390);
  });
});
