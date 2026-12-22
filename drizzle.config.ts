import { existsSync } from 'node:fs';

import { defineConfig } from 'drizzle-kit';

// Locally, DATABASE_URL comes from .env.local. In CI it is already in the environment.
if (existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

// `generate` and `check` never connect, so they work without a database. Migrations don't run
// through drizzle-kit: use `npm run db:migrate` (local only) instead.
const LOCAL_DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  schemaFilter: ['public'],
  dbCredentials: { url: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL },
});
