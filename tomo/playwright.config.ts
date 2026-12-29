import { defineConfig, devices } from '@playwright/test';

const origin = 'http://localhost:4197';
const app = `${origin}/tomo/`;
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  timeout: ci ? 150_000 : 45_000,
  workers: ci ? 1 : 2,
  use: {
    baseURL: app,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  expect: {
    timeout: ci ? 45_000 : 20_000,
    toHaveScreenshot: {
      animations: 'disabled',
      maxDiffPixelRatio: 0.015,
    },
  },
  snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chromium',
        viewport: { width: 1440, height: 900 },
        launchOptions: {
          args: ci ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
        },
      },
    },
  ],
  webServer: {
    command:
      'pnpm exec vite build --outDir node_modules/.cache/tomo-e2e --emptyOutDir && pnpm exec vite preview --outDir node_modules/.cache/tomo-e2e --port 4197 --strictPort --bypass-lock',
    env: { TOMO_BASE: '/tomo/' },
    url: app,
    timeout: 60_000,
  },
});
