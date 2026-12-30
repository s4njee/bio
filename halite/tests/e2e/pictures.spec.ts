import { command, expect, open, test, viewport } from './fixtures';

/** What the renderer draws, compared with pictures that a person has looked at. */
const PICTURES: Readonly<Record<string, readonly [string, string?]>> = {
  salt: ['#/salt'],
  'space-filling': ['#/copper', 'style space-filling'],
  wireframe: ['#/diamond', 'style wireframe; repeat 2 2 2'],
  polyhedra: ['#/perovskite', 'repeat 2 2 2; polyhedra Ti'],
  layers: ['#/copper', 'repeat 2 2 2; layers on; style space-filling'],
  holes: ['#/copper', 'holes octahedral'],
  plane: ['#/salt', 'plane 1 1 1'],
  slice: ['#/copper', 'repeat 3 3 3; slice 1 1 1 1; style space-filling'],
  alloy: ['#/superconductor'],
  grain: ['#/salt', 'grain on'],
  beside: ['#/diamond', 'open graphite; beside diamond'],
};

for (const [name, [hash, commands]] of Object.entries(PICTURES)) {
  test(name, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, hash);
    if (commands) {
      await command(page, commands);
      await page.getByRole('button', { name: 'Close', exact: true }).last().click();
    }
    await expect(viewport(page)).toHaveScreenshot(`${name}.png`);
  });
}
