import { type Page, test as base, expect } from '@playwright/test';

/** A page that has seen the first hints, and that fails the test when anything goes wrong in it. */
export const test = base.extend<{ hints: boolean }>({
  hints: [false, { option: true }],
  page: async ({ page, hints }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    if (!hints) await page.addInitScript(() => localStorage.setItem('halite.walkthrough', 'done'));
    await use(page);
    expect(problems).toEqual([]);
  },
});

export { expect };

export const viewport = (page: Page) => page.locator('.viewport-host');
export const panel = (page: Page) => page.locator('.side-panel');

/** Goes to an address and waits for the crystal. */
export async function open(page: Page, hash: string): Promise<void> {
  await page.goto(`/${hash}`);
  await expect(page.locator('.viewport-host canvas')).toBeVisible();
}

export async function command(page: Page, text: string): Promise<void> {
  const prompt = page.getByLabel('Halite>');
  if (!(await prompt.isVisible()))
    await page.getByRole('button', { name: 'Show what I did' }).click();
  await prompt.fill(text);
  await prompt.press('Enter');
}
