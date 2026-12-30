import { defineConfig, devices } from '@playwright/test';

/** Chromium leaves WebGPU off on Linux, and without these finds no graphics card there. */
const LINUX_GPU = [
  '--enable-unsafe-webgpu',
  '--enable-features=Vulkan',
  '--use-angle=vulkan',
  '--ignore-gpu-blocklist',
];

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  // Every page renders with WebGPU, and they share one graphics card.
  workers: process.env.CI ? 1 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: process.env.CI ? 120_000 : 30_000,
  snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
  expect: {
    timeout: process.env.CI ? 30_000 : 6_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.02 },
  },
  use: {
    baseURL: 'http://localhost:4176',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // The full browser, because the smaller headless one has no WebGPU.
        channel: 'chromium',
        launchOptions: {
          args: process.env.CI
            ? [
                '--enable-unsafe-webgpu',
                '--use-webgpu-adapter=swiftshader',
                '--enable-features=Vulkan',
              ]
            : process.platform === 'linux'
              ? LINUX_GPU
              : [],
        },
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview',
    url: 'http://localhost:4176',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
