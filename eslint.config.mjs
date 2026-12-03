import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/', 'node_modules.nosync/', 'dist/', 'test-results/', 'playwright-report/', '.lighthouseci/', '.impeccable/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts', 'vite.config.ts'],
    extends: [tseslint.configs.recommended],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // Unit tests feed core deliberately partial and malformed input
    files: ['tests/unit/core.test.ts'],
    rules: { '@typescript-eslint/ban-ts-comment': 'off' },
  },
  {
    files: ['public/sw-push.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.serviceworker } },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { sourceType: 'module', globals: { ...globals.node } },
  },
  {
    // Playwright runs some of this code inside the page
    files: ['tests/e2e/**'],
    languageOptions: { globals: { ...globals.browser } },
  },
);
