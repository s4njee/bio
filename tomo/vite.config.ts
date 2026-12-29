import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: process.env.TOMO_BASE ?? './',
  plugins: [solid()],
  build: {
    target: 'es2024',
  },
  server: { port: 5194, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
