export default {
  // baseUrl: '*', // Base URL prefix for handler paths. Default: * (matches any origin)
  // outputPath: 'src/mocks', // Root output path. Generated files go to {outputPath}/generated and editable files to {outputPath}/config
  clean: true, // Clean generated/ directory before regenerating (removes stale handlers)
  force: true, // Force overwrite of config files (use with clean: true to also remove config/)
  // globalDelay: true, // true (default delay) | number (custom ms) | false (per-handler delay)
  ignoreEndpoints: [{ method: 'post', path: '**/bulk' }],
  openApiPath: 'openapi.json',
  postHooks: ["npx eslint --fix 'src/mocks/**/*.ts'", "npx prettier --write 'src/mocks/**/*.ts'"],
  tsTypesPath: 'src/generated/placeholderApi.ts',
};
