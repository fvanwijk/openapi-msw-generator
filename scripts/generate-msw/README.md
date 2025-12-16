# MSW Handler Generator

A CLI utility that generates Mock Service Worker (MSW) handlers and mock data from an OpenAPI specification.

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
  openApiPath: 'openapi.json',
  tsTypesPath: 'src/generated/placeholderApi.ts',
  baseUrl: '*', // Optional: Base URL prefix for handler paths. Default: * (matches any origin)
  globalDelay: true, // Optional: true (default delay) | number (custom ms) | false (per-handler delay)
  clean: false, // Optional: Clean generated/ directory before regenerating (removes stale handlers)
  force: false, // Optional: Force overwrite of config files (use with clean: true to also remove config/)
  postHooks: ['npx prettier --write src/mocks/**/*.ts', 'npx eslint --fix src/mocks/**/*.ts'],
};
```

### Configuration Options

- `openApiPath` - Path to your OpenAPI specification file (relative or absolute)
- `tsTypesPath` - Path to the generated TypeScript types
- `baseUrl` - (Optional) Base URL prefix for handler paths. Default: `*` (matches any origin)
- `globalDelay` - (Optional) Controls delay behavior:
  - `true` (default): Adds global delay handler with MSW's default delay
  - `number`: Adds global delay handler with custom milliseconds (e.g., `500`)
  - `false`: No global delay handler; adds `await delay()` to each individual handler
- `clean` - (Optional) Clean generated/ directory before regenerating (removes stale handlers)
- `force` - (Optional) Force overwrite of config files (use with clean: true to also remove config/)
- `postHooks` - (Optional) Commands to run after generation (e.g., formatters, linters)

## CLI Options

All config parameters can be overridden via command-line arguments:

- `--openApiPath` - Path to the OpenAPI specification file
- `--tsTypesPath` - Path to the generated TypeScript types
- `--baseUrl` - Base URL prefix for handler paths
- `--globalDelay` - Global delay for all handlers (true, false, or number in ms)
- `--clean` - Clean generated/ directory before regenerating (removes stale handlers)
- `--force` / `-f` - Force overwrite of config files (use with --clean to also remove config/)
- `--postHook` - Command to run after generation (can be specified multiple times)
- `--help` / `-h` - Display usage guide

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

- `src/mocks/generated/schemas.ts` - StandardSchemaV1-compliant schemas for MSW Data collections
- `src/mocks/generated/{path}.ts` - Handler files grouped by path with collections and HTTP handlers
- `src/mocks/config/{schema}.ts` - Default factory functions and type converters per schema (editable)
- `src/mocks/handlers.ts` - Main handler export with global delay handler

### File Structure

```
src/mocks/
├── generated/
│   ├── schemas.ts           # MSW Data schemas
│   ├── posts.ts             # Posts handlers & collection
│   ├── users.ts             # Users handlers & collection
│   └── ...
├── config/
│   ├── post.ts              # Post factory (editable)
│   ├── user.ts              # User factory (editable)
│   └── ...
├── handlers.ts              # Main export
└── browser.ts               # MSW browser setup (manual)
```

**Note:** Config files are only generated if they don't exist (to preserve manual edits), unless `--force` is used.

## Flag Behavior

- **No flags**: Overwrites handlers, creates config files only if they don't exist (preserves manual edits)
- **`--clean`**: Removes generated/ directory, overwrites handlers, creates config files only if they don't exist
- **`--force`**: Overwrites handlers and all config files (ignores existing config)
- **`--clean --force`**: Removes both generated/ and config/ directories, regenerates everything from scratch

## Features

### MSW Data Collections

Uses `@msw/data` for persistent mock data with StandardSchemaV1 schemas:

```typescript
import { Collection } from '@msw/data';
import { postSchema } from './schemas';

export const postCollection = new Collection({ schema: postSchema });
await postCollection.createMany(5, (i) => createPost({ id: String(i + 1) }));
```

### Type-Safe Handlers

Generates fully typed handlers from OpenAPI spec:

```typescript
export const getPostsHandler = http.get<never, never, Post[]>('*/posts', async () => {
  const items = await postCollection.findMany();
  return HttpResponse.json(items);
});
```

### Customizable Defaults

Per-schema config files for custom mock data (preserved on regeneration):

```typescript
export const createPost = (overrides: Partial<Post> = {}, index?: number): Post => ({
  id: index !== undefined ? String(index + 1) : '',
  title: 'title',
  body: 'body',
  userId: '',
  ...overrides,
});
```

### Path Parameter Conversion

Automatic type conversion for path parameters with `mapToQueryCondition`:

```typescript
export const getPostByIdHandler = http.get<{ id: string }, never, Post>(
  '*/posts/:id',
  async ({ params }) => {
    const item = await postCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });
  },
);
```

### Path-Based Grouping

Handlers are grouped by path (not tags or schemas) for better organization:

- `/posts` → `posts.ts`
- `/posts/:id` → `posts.ts` (same group)
- `/users` → `users.ts`

### Global Delay Handler

Configurable delay simulation for realistic network behavior:

```typescript
// globalDelay: true (default)
export const delayHandler = http.all('*', async () => {
  await delay();
});

// globalDelay: 500 (custom ms)
export const delayHandler = http.all('*', async () => {
  await delay(500);
});

// globalDelay: false (per-handler)
// No global delay, each handler has its own delay() call
```

### Additional Features

- **Enum Support** - Inline enum values without extra schemas
- **Property Names as Defaults** - String properties use their name as default value
- **Index-Based Data** - Optional index parameter for generating unique mock data
- **Post Hooks** - Run formatters and linters automatically after generation
- **DRY Schemas** - Generic schema helper function eliminates repetition
- **Wildcard URLs** - All handlers use wildcard URLs (`*/path`) for flexibility
- **Request/Response Matching** - Proper handling of request and response body schemas
- **Status Code Handling** - Supports 200-299, 204/205 no-content, and error responses

## Architecture

The generator is organized into modular components:

- `index.ts` - Main orchestrator and entry point
- `cli.ts` - CLI argument parsing and help display
- `config-loader.ts` - Configuration file loading
- `parser.ts` - OpenAPI specification parsing
- `schema-generator.ts` - StandardSchemaV1 schema generation
- `mock-factory.ts` - Default factory and type converter generation
- `code-generator.ts` - Handler file assembly
- `handler-generator.ts` - Individual handler code generation
- `string-utils.ts` - String transformation utilities
- `types.ts` - TypeScript type definitions

## Customizing Mocks

You can customize the generated mock data by editing the config files:

```typescript
// src/mocks/config/post.ts
export const createPost = (overrides: Partial<Post> = {}, index?: number): Post => ({
  id: index !== undefined ? String(index + 1) : '',
  title: 'Custom Default Title', // Customize here
  body: 'Custom Default Body', // Customize here
  userId: '',
  ...overrides,
});
```

These changes are preserved on regeneration (unless `--force` is used).

## Handler Naming

Handlers are named based on:

1. **operationId** if present in OpenAPI spec (e.g., `GetPosts` → `getPostsHandler`)
2. **Path + Method** if no operationId (e.g., `GET /posts/{id}` → `getPostsIdHandler`)

## Integration with MSW

After generating handlers, import them in your MSW setup:

```typescript
// src/mocks/browser.ts
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);

// src/main.tsx
if (import.meta.env.DEV) {
  const { worker } = await import('./mocks/browser');
  await worker.start();
}
```

## OpenAPI Support

The generator supports:

- OpenAPI 3.0.x specifications
- All HTTP methods (GET, POST, PUT, PATCH, DELETE)
- Path parameters with type information (`string`, `number`, `integer`)
- Schema references (`$ref`)
- Request and response body schemas
- Multiple response status codes
- Path-level and operation-level parameters
- Binary format handling (returns `Blob` instances)

## Requirements

- Node.js 18+
- TypeScript with ES modules
- MSW 2.x
- @msw/data 1.x
- An OpenAPI 3.0.x specification file
- Generated TypeScript types from OpenAPI (e.g., via Orval)

## Troubleshooting

### Config file not found

Ensure `generate-msw.config.ts` exists in your project root with the correct export:

```typescript
export default {
  openApiPath: 'openapi.json',
  tsTypesPath: 'src/generated/placeholderApi.ts',
};
```

### Type imports not working

Verify the `tsTypesPath` in your config points to the correct file with your generated types.

### Handlers not grouped as expected

Handlers are grouped by path, not tags or schemas. Endpoints with different paths will be in separate files.

### Collections not using latest data

Collections are seeded on initialization. Restart your dev server or refresh the page to regenerate collections with updated mock data.
