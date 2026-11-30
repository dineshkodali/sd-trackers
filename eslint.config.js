import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// Deliberately a bug-finding baseline (not a style guide): the existing codebase predates ESLint.
export default tseslint.config(
  {
    ignores: [
      'repository-cleanup/review-before-deletion/**',
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'application-map/**',
      'design/**',
      'scratch/**',
      'status/**',
      'public/**',
      '.testing/**',
      'test-results/**',
      'playwright-report/**',
      'sdtracker-skill/**',
      'local/**',
      '.claude/**',
      '.agents/**',
      '.codex/**',
      '.claude-flow/**',
      '.swarm/**',
      '.document-pack/**',
      'scripts/codemods/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,cjs,mjs}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // Existing debt (16 hits, mostly a helper named useDirect called outside components): reported as warnings, tracked in docs/CI-CD/application-audit.md.
      'react-hooks/rules-of-hooks': 'warn',
      'no-undef': 'off', // tsc --noEmit already covers undefined identifiers in TS
      'prefer-const': 'warn',
      'no-useless-assignment': 'warn',
      'no-useless-escape': 'warn',
      'no-irregular-whitespace': 'warn',
      'no-case-declarations': 'warn',
      'preserve-caught-error': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
);
