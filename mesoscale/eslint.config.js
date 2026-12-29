import js from '@eslint/js';
import solid from 'eslint-plugin-solid/configs/typescript';
import globals from 'globals';
import ts from 'typescript-eslint';

const only = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

export default ts.config(
  { ignores: ['dist', 'node_modules', 'design-system', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['src/**/*.{ts,tsx}'], ...solid, languageOptions: { globals: globals.browser } },
  { files: ['scripts/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  // Plan, section 3: sim/ moves balls and knows neither molecules nor pages.
  only(
    ['src/sim/**'],
    [
      {
        group: ['../*', 'solid-js', '@solidjs/*'],
        message: 'The simulation depends on nothing else in the app.',
      },
    ],
  ),
  // engine/ draws what it is given and knows no biology.
  {
    ...only(
      ['src/engine/**'],
      [
        {
          group: ['../*', 'solid-js', '@solidjs/*'],
          message: 'The engine depends on nothing else in the app.',
        },
      ],
    ),
    ignores: ['src/engine/gpu/**'],
  },
  only(
    ['src/engine/gpu/**'],
    [
      { regex: '^\\.\\./\\.\\./', message: 'The engine depends on nothing else in the app.' },
      {
        group: ['solid-js', '@solidjs/*'],
        message: 'The engine depends on nothing else in the app.',
      },
    ],
  ),
  {
    ...only(
      ['src/**'],
      [{ group: ['**/engine/gpu/*'], message: 'Only src/engine may reach the GPU code.' }],
    ),
    ignores: ['src/engine/**', 'src/sim/**'],
  },
);
