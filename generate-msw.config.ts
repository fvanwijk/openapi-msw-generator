export default {
  openApiPath: "openapi.json",
  tsTypesPath: "../generated/placeholderApi.ts",
  // globalDelay: true, // true (default delay) | number (custom ms) | false (per-handler delay)
  postHooks: [
    "npx prettier --write src/mocks/**/*.ts",
    "npx eslint --fix src/mocks/**/*.ts",
  ],
};
