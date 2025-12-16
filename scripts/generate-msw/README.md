# MSW Handler Generator

This is a custom MSW handler generator that creates request handlers and mock data from an OpenAPI specification.

## Quick Start

```bash
# Generate MSW handlers from OpenAPI spec
npm run generate:msw

# Show help and options
npm run generate:msw -- --help
```

## Configuration

Create a `generate-msw.config.ts` file in your project root:

```typescript
export default {
  openApiPath: "openapi.json",
  tsTypesPath: "../generated/placeholderApi.ts",
  globalDelay: true, // true (default delay) | number (custom ms) | false (per-handler delay)
  clean: false, // Clean all generated files before regenerating (preserves browser.ts)
  force: false, // Force regeneration of config files even if they exist
  postHooks: [
    "npx prettier --write src/mocks/**/*.ts",
    "npx eslint --fix src/mocks/**/*.ts",
  ],
};
```

## CLI Options

All config parameters can be overridden via command-line arguments:

- `--openApiPath` - Path to the OpenAPI specification file
- `--tsTypesPath` - Path to the generated TypeScript types
- `--globalDelay` - Global delay for all handlers (true, false, or number in ms)
- `--clean` - Clean all generated files before regenerating
- `--force` - Force regeneration of config files even if they exist
- `--postHook` - Command to run after generation (can be specified multiple times)
- `--help` - Display usage guide

## Examples

```bash
# Generate with config file
npm run generate:msw

# Override config with CLI arguments
npm run generate:msw -- --openApiPath=./api.json --force

# Clean and regenerate everything
npm run generate:msw -- --clean --force

# Add custom post hooks
npm run generate:msw -- --postHook="prettier --write src/mocks/**"
```

## Generated Files

The generator creates:

- `src/mocks/schemas.ts` - StandardSchemaV1-compliant schemas for MSW Data collections
- `src/mocks/config/*.ts` - Default factory functions and type converters per schema
- `src/mocks/*.ts` - Handler files with collections and HTTP handlers
- `src/mocks/handlers.ts` - Main handler export

**Note:** Config files are only generated if they don't exist (to preserve manual edits), unless `--force` is used.

## Architecture

The generator is organized into modular components:

- `generate-msw.ts` - Main orchestrator and CLI interface
- `config-loader.ts` - Configuration file loading
- `parser.ts` - OpenAPI specification parsing
- `schema-generator.ts` - StandardSchemaV1 schema generation
- `mock-factory.ts` - Default factory and type converter generation
- `code-generator.ts` - Handler file assembly
- `handler-generator.ts` - Individual handler code generation
- `string-utils.ts` - String transformation utilities
- `types.ts` - TypeScript type definitions

## Features

- **MSW Data Collections** - Uses `@msw/data` for persistent mock data with StandardSchemaV1 schemas
- **Type-Safe** - Generates fully typed handlers and factories from OpenAPI spec
- **Customizable Defaults** - Per-schema config files for custom mock data
- **Path Parameter Conversion** - Automatic type conversion for path parameters
- **Enum Support** - Inline enum values without extra schemas
- **Property Names as Defaults** - String properties use their name as default value
- **Index-Based Data** - Optional index parameter for generating unique mock data
- **Post Hooks** - Run formatters and linters automatically after generation
- **DRY Schemas** - Generic schema helper function eliminates repetition
