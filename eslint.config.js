// @ts-check

const { createLintConfig } = require('@openedx/frontend-base/tools');

module.exports = createLintConfig(
  {
    files: [
      'src/**/*',
      'site.config.*',
    ],
  },
  {
    ignores: [
      'coverage/*',
      'dist/*',
      // Runs only inside a frontend-app-learning checkout.
      'example.site.config.dev.tsx',
      'node_modules/*',
    ],
  },
);
