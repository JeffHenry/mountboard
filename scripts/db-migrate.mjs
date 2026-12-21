// `npm run db:migrate`: applies migrations to the LOCAL database only.
import { assertLocalDb } from './lib/assert-local-db.mjs';
import { runMigrations } from './lib/run-migrations.mjs';

try {
  await runMigrations(assertLocalDb(process.env.DATABASE_URL));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
