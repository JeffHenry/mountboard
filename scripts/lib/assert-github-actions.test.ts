import { describe, expect, it } from 'vitest';

import { assertGithubActions } from './assert-github-actions.mjs';

describe('assertGithubActions', () => {
  it('allows a GitHub Actions job', () => {
    expect(() => assertGithubActions({ GITHUB_ACTIONS: 'true' })).not.toThrow();
  });

  it.each([{}, { GITHUB_ACTIONS: 'false' }, { GITHUB_ACTIONS: '1' }, { CI: 'true' }])(
    'refuses to run outside GitHub Actions (%j)',
    (env) => {
      expect(() => assertGithubActions(env)).toThrow(
        'db:migrate:remote only runs in GitHub Actions.',
      );
    },
  );
});
