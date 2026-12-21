import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['out/**', 'node_modules/**', 'assets/**', 'release/**', 'test-results/**', '.claude/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': [
        'error',
        { allowForKnownSafeCalls: [{ from: 'package', name: 'test', package: 'node:test' }] },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Remote content must never reach Node or the shell through us.
      'no-restricted-properties': [
        'error',
        { object: 'shell', property: 'openExternal', message: 'Route external protocols through the navigation policy (AGENTS.md).' },
      ],
    },
  },
  {
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // BUG-159 Electron Fiddle: plain JavaScript, kept runnable in Electron Fiddle exactly as filed upstream.
    files: ['test/live-mp3/fiddle/**/*.js'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      sourceType: 'commonjs',
      globals: {
        require: 'readonly', process: 'readonly', __dirname: 'readonly', console: 'readonly', Buffer: 'readonly',
        setInterval: 'readonly', clearInterval: 'readonly', setTimeout: 'readonly',
        document: 'readonly', location: 'readonly', performance: 'readonly', URLSearchParams: 'readonly',
      },
    },
    rules: {
      ...tseslint.configs.disableTypeChecked.rules,
      '@typescript-eslint/no-require-imports': 'off', // a Fiddle's main.js is CommonJS
    },
  },
);
