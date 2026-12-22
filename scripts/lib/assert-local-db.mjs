// Refuses to touch any database that isn't on this machine. Called by `npm run db:migrate`,
// `npm run db:seed` and the integration test setup, so a staging or production URL in
// .env.local can't be migrated, seeded or wiped by accident.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Returns `url` if it points at a local Postgres; throws otherwise. The error names the host but
 * never the full URL, which holds the password.
 *
 * @param {string | undefined} url
 * @returns {string}
 */
export function assertLocalDb(url) {
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env.local and fill it from `npm run db:status`.',
    );
  }

  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error('DATABASE_URL is not a valid URL.');
  }

  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `Refusing to use the database at ${host}: only a local database is allowed here. ` +
        'Staging and production are migrated by GitHub Actions.',
    );
  }
  return url;
}
