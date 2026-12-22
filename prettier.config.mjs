/** @type {import('prettier').Config} */
const config = {
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
  overrides: [
    {
      // Keep the double quotes GitHub and Claude Code docs use in YAML and front matter.
      files: ['*.yml', '*.yaml', '*.md'],
      options: { singleQuote: false },
    },
  ],
};

export default config;
