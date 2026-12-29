import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';
import { offline } from './scripts/offline.ts';

export default defineConfig({
  // Relative URLs, so the build works from any folder of a static host.
  base: './',
  plugins: [solid(), offline()],
  build: { target: 'es2024' },
  worker: { format: 'es' },
  server: { port: 5176, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
