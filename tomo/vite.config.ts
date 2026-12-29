import { rm } from 'node:fs/promises';
import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

/** Scans that are here, but not on scans.mk7s.dev. `pnpm build:site` leaves them and their files out. */
const NOT_ON_THE_SITE = ['heart'];

export default defineConfig(({ mode }) => ({
  base: process.env.TOMO_BASE ?? './',
  define: {
    'import.meta.env.HIDDEN': JSON.stringify(mode === 'site' ? NOT_ON_THE_SITE : []),
  },
  plugins: [
    solid(),
    {
      name: 'leave-out-hidden-scans',
      async closeBundle() {
        if (mode !== 'site') return;
        for (const id of NOT_ON_THE_SITE) await rm(`dist/${id}`, { recursive: true, force: true });
      },
    },
  ],
  build: {
    target: 'es2024',
  },
  server: { port: 5194, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
}));
