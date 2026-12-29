import js from '@eslint/js';
import solid from 'eslint-plugin-solid/configs/typescript';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  {
    ignores: [
      'dist',
      'public',
      'node_modules',
      'design-system',
      'docs/reference',
      'test-results',
      'playwright-report',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['src/**/*.{ts,tsx}'], ...solid, languageOptions: { globals: globals.browser } },
  { files: ['scripts/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
);
