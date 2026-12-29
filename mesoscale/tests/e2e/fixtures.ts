import { type Page, test as base, expect } from '@playwright/test';

/** A page that fails the test when anything goes wrong in it. */
export const test = base.extend({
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

export { expect };

export const viewport = (page: Page) => page.locator('.viewport-host');
export const panel = (page: Page) => page.locator('.side-panel');
export const status = (page: Page) => page.locator('.status-bar');

/** Goes to an address and waits until the place is filled. */
export async function open(page: Page, hash: string): Promise<void> {
  await page.goto(`/${hash}`);
  await expect(status(page)).toContainText('large molecules');
}

/** Goes to the page with all of the places. */
export async function startPage(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'All places' }).click();
  await expect(page.locator('.place')).toHaveCount(33);
}
