// Guards `npm run db:migrate:remote`, which migrates staging or production. It may only run inside
// a GitHub Actions job, where the target database comes from an environment secret.

/**
 * Throws unless running in GitHub Actions.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {void}
 */
export function assertGithubActions(env) {
  if (env.GITHUB_ACTIONS !== 'true') {
    throw new Error(
      'db:migrate:remote only runs in GitHub Actions. Use `npm run db:migrate` for the local database.',
    );
  }
}
