// `npm run db:migrate:remote`: applies migrations to staging or production. GitHub Actions only;
// Claude Code's settings and guard hook block it locally.
import { assertGithubActions } from './lib/assert-github-actions.mjs';
import { runMigrations } from './lib/run-migrations.mjs';

try {
  assertGithubActions(process.env);
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Check the environment secret for this job.');
  }
  // Staging and production are reached over the internet, so the connection must be encrypted.
  await runMigrations(url, { ssl: 'require' });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
