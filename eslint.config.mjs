import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

const CROSS_TENANT_MESSAGE =
  'Only the status page and cron routes may read across shops. See docs/adr/0002-tenancy-enforcement.md.';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'blob-report/**',
    'drizzle/**',
    'next-env.d.ts',
    'src/components/ui/**',
  ]),
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, 'ts-nocheck': true },
      ],
      'no-console': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/server/cross-tenant', '**/server/cross-tenant'],
              message: CROSS_TENANT_MESSAGE,
            },
          ],
        },
      ],
    },
  },
  {
    // `[[]` matches a literal `[`, so this is the folder `s/[token]/`.
    files: ['src/app/s/[[]token]/**', 'src/app/api/cron/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', 'tests/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['scripts/**', '.claude/**'],
    rules: { 'no-console': 'off' },
  },
  prettier,
]);
