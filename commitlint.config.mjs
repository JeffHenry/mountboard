/** @type {import('@commitlint/types').UserConfig} */
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // CLAUDE.md keeps the summary line under 72 characters.
    'header-max-length': [2, 'always', 72],
  },
};

export default config;
