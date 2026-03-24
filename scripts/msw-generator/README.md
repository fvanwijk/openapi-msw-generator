# MSW Generator

A TypeScript tool that generates Mock Service Worker (MSW) handlers from OpenAPI 3.0 specifications.

## Features

- Model-first approach for predictable generation
- TypeScript template literals for type-safe code generation
- Modular architecture with single-responsibility components
- Support for complex path grouping and nested resources
- Smart schema dependency analysis
- Collection-based CRUD operations using MSW Data

## Installation

```bash
cd scripts/msw-generator
npm install
npm run build
```

## Usage

Create a `generate-msw.config.ts` file in your project root:

```typescript
export default {
  openApiPath: './openapi.json',
  tsTypesPath: './src/generated/api.ts',
  baseUrl: '*',
  globalDelay: true,
  ignoreEndpoints: [
    { tag: 'internal-*' },
    { path: '/admin/**' },
    { method: 'post', path: '/v1/private/**' },
  ],
  clean: false,
  force: false,
};
```

Run the generator:

```bash
node scripts/msw-generator/dist/index.js
```

Or with CLI options:

```bash
node scripts/msw-generator/dist/index.js --clean --force
```

## Configuration

See `generate-msw.config.ts` for all available options.

`ignoreEndpoints` supports this type:

```typescript
({ path: string; method?: string } | { tag: string })[]
```

- `path` supports glob matching.
- `tag` supports glob matching.
- If `method` is omitted, all methods are ignored for matching paths.

## Architecture

The generator follows a model-first approach:

1. **Parse**: Extract data from OpenAPI spec
2. **Analyze**: Build dependency graph and determine file structure
3. **Build Model**: Create complete generation model
4. **Validate**: Ensure model is complete and valid
5. **Generate**: Produce files using TypeScript template literals

## Generated Files

- `src/mocks/generated/handlers.ts` - Main handler exports
- `src/mocks/generated/schemas.ts` - MSW Data schemas
- `src/mocks/generated/{resource}.ts` - Handler files per resource
- `src/mocks/config/{schema}.ts` - Factory functions (editable)

## Testing

Tests are written with Vitest and colocated with source files:

```bash
cd scripts/msw-generator
npm test              # Run in watch mode
npm test run          # Run once
```

Test files are located next to their source files (e.g., `string-utils.test.ts` next to `string-utils.ts`).

Current test coverage: 62 tests across 7 test files, all passing ✅
