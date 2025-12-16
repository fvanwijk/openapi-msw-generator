export default {
  openApiPath: "openapi.json",
  postHooks: [
    "npx prettier --write src/mocks/**/*.ts",
    "npx eslint --fix src/mocks/**/*.ts",
  ],
  tsTypesPath: "../generated/placeholderApi.ts",
  // globalDelay: true, // true (default delay) | number (custom ms) | false (per-handler delay)
  // clear: true, // Clear all generated files before regenerating (preserves browser.ts)
  // force: true, // Force regeneration of config files even if they exist
};
