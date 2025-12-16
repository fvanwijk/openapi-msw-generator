export default {
  openApiPath: 'openapi.json',
  postHooks: ["npx eslint --fix 'src/mocks/**/*.ts'", "npx prettier --write 'src/mocks/**/*.ts'"],
  tsTypesPath: '../generated/placeholderApi.ts',
  // baseUrl: '*', // Base URL prefix for handler paths. Default: * (matches any origin)
  // globalDelay: true, // true (default delay) | number (custom ms) | false (per-handler delay)
  clean: true, // Clean all generated files before regenerating (preserves browser.ts)
  force: true, // Force regeneration of config files even if they exist
};
