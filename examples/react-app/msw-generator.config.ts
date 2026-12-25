export default {
  // baseUrl: '*', // Base URL prefix for handler paths. Default: * (matches any origin)
  // outputPath: 'src/mocks', // Root output path. Generated files go to {outputPath}/generated and editable files to {outputPath}/config
  clean: true, // Clean generated/ directory before regenerating (removes stale handlers)
  force: false, // Keep the hand edits in config/. With true, config files are overwritten
  // globalDelay: true, // true (default delay) | number (custom ms) | false (per-handler delay)
  // Ignored endpoints are written by hand, see src/mocks/handlers/bulkPosts.ts
  ignoreEndpoints: [{ method: 'post', path: '**/bulk' }],
  openApiPath: 'openapi.json',
  postHooks: ["npx eslint --fix 'src/mocks/**/*.ts'", "npx prettier --write 'src/mocks/**/*.ts'"],
  tsTypesPath: 'src/generated/placeholderApi.ts',
};
