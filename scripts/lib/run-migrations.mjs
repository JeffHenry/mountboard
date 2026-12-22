import { existsSync } from 'node:fs';

import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const MIGRATIONS_FOLDER = 'drizzle';

/**
 * Applies pending migrations from drizzle/ to the database at `url`. Callers check that the
 * target is allowed before calling this.
 *
 * Pass `{ ssl: 'require' }` for a hosted database: Supabase's connection strings don't include
 * `sslmode`, so without it the connection would not be encrypted.
 *
 * @param {string} url
 * @param {{ ssl?: 'require' | false }} [options]
 * @returns {Promise<void>}
 */
export async function runMigrations(url, { ssl = false } = {}) {
  if (!existsSync(`${MIGRATIONS_FOLDER}/meta/_journal.json`)) {
    console.log('No migrations yet. Nothing to apply.');
    return;
  }

  const client = postgres(url, { max: 1, ssl, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
    console.log('Migrations applied.');
  } finally {
    await client.end();
  }
}
