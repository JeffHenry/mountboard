import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Unit tests: no network, no database. Integration tests use vitest.integration.config.mts.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // `server-only` throws outside React Server Components; tests import server modules directly.
      'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    unstubEnvs: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // Routes are covered by e2e tests; shadcn primitives are generated.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/app/**', 'src/components/ui/**'],
      thresholds: {
        lines: 80,
        'src/rules/**': { lines: 90 },
        'src/lib/money.ts': { lines: 90 },
      },
    },
  },
});
