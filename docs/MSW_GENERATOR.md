# MSW Handler Generator

A CLI utility that generates Mock Service Worker (MSW) handlers from an OpenAPI specification.

## Features

- ✅ Generates MSW handlers grouped by OpenAPI response schemas
- ✅ Creates mock factory functions for each schema
- ✅ Supports all HTTP methods with proper status code handling
- ✅ Automatically names handlers from `operationId` or path
- ✅ Generates type-safe mocks using TypeScript
- ✅ Reusable and overridable mock factories with array generators
- ✅ Wildcard URL matching for flexible testing
- ✅ Extracts path parameters from OpenAPI spec
- ✅ Request/response schema matching for body passthrough
- ✅ Handles 204/205 no-content responses
- ✅ Global delay handler for realistic network simulation
- ✅ Modular codebase for maintainability

## Installation

The generator is already set up in this project. Just run:

```bash
npm run generate:msw
```

## Configuration

Create a `generate-msw.config.ts` file in your project root:

```typescript
export default {
  openApiPath: "openapi.json",
  typesDir: "../generated/jSONPlaceholder",
  globalDelay: true, // Optional: true (default) | number | false
};
```

### Configuration Options

- `openApiPath`: Path to your OpenAPI specification file (relative or absolute)
- `typesDir`: Import path for generated TypeScript types (relative to mocks directory)
- `zodSchemasPath`: (Optional) Import path for generated Zod schemas (relative to mocks directory). When provided, creates MSW Data collections seeded with 5 items per schema
- `globalDelay`: (Optional) Controls delay behavior:
  - `true` (default): Adds global delay handler with MSW's default delay (`await delay()`)
  - `number`: Adds global delay handler with custom milliseconds (`await delay(500)`)
  - `false`: No global delay handler; adds `await delay()` to each individual handler

#### Global Delay Examples

**Default delay (true)**:

```typescript
// handlers.ts
export const delayHandler = http.all("*", async () => {
  await delay(); // MSW default (realistic network delay)
});
```

**Custom delay (number)**:

```typescript
// handlers.ts
export const delayHandler = http.all("*", async () => {
  await delay(500); // 500ms delay
});
```

**Per-handler delay (false)**:

```typescript
// post.ts - delay import added
import { http, HttpResponse, delay } from "msw";

// Each handler has its own delay
export const getPostsHandler = http.get("*/posts", async ({ request }) => {
  await delay();
  return HttpResponse.json(createPosts());
});
```

## Usage

1. Ensure you have a `generate-msw.config.ts` file configured
2. Ensure you have an OpenAPI specification file at the configured path
3. Run the generator:
   ```bash
   npm run generate:msw
   ```
4. The generator creates files in `src/mocks/`:
   - `{schema}.ts` - Combined mock factories and handlers for each schema
   - `handlers.ts` - Central export with global delay handler

## Generated Files

The generator creates two types of files in `src/mocks/`:

### 1. Schema Files (`{schema}.ts`)

One file per OpenAPI schema containing:

- **Zod imports** (if `zodSchemasPath` configured): Imports the response schema for MSW Data collections
- **MSW Data Collection** (if `zodSchemasPath` configured): Exported collection seeded with 5 items
- **Mock factory functions**: `createPost()` for single instances, `createPosts(length)` for arrays
- **MSW handlers**: Type-safe request handlers for all endpoints returning that schema
- **Handler exports**: Array of all handlers for the schema (e.g., `postHandlers`)

Example structure:

- Type imports from your generated types
- Zod schema imports and MSW Data collection (optional)
- Mock factory with default values and overrides support
- Array factory with configurable length
- HTTP handlers (GET, POST, PUT, PATCH, DELETE) with proper TypeScript generics
- Exported handler array for easy composition

When `zodSchemasPath` is configured:

```typescript
import { getPostsIdResponse } from "../generated/placeholderApi.zod";
import { Collection } from "@msw/data";
export const postCollection = new Collection({ schema: getPostsIdResponse });
postCollection.createMany(5, (i) => createPost({ id: String(i + 1) }));
```

### 2. Main Handler File (`handlers.ts`)

Central export file containing:

- **Delay handler** (if `globalDelay` is not `false`): Global network delay simulation
- **Combined handlers**: Aggregated array of all schema handlers

The delay behavior depends on your `globalDelay` configuration:

- `true`: Uses MSW's default delay
- `number`: Uses custom milliseconds
- `false`: No global delay (per-handler delays instead)

## Key Features Explained

### Schema-Based Grouping

Handlers are grouped by their response schema (not tags). All endpoints returning the same schema are combined in one file for better organization.

### Array Mock Factories

Generated array factories accept a `length` parameter:

```typescript
createPosts(5); // Creates 5 posts
createPosts(); // Creates 3 posts (default)
```

### Wildcard URL Matching

All handlers use wildcard URLs (`*/path`) for flexibility across different base URLs:

```typescript
http.get("*/posts", ...); // Matches any domain
```

### Path Parameter Extraction

Path parameters are extracted from the OpenAPI spec's `parameters` array with proper type inference:

```typescript
// OpenAPI: { name: "id", schema: { type: "string" } }
http.get<{ id: string }, never, Post>("*/posts/:id", ...);

// OpenAPI: { name: "id", schema: { type: "integer" } }
http.get<{ id: string }, never, Post>("*/posts/:id", ({ params }) => {
  const { id } = params;
  return HttpResponse.json(createPost({ id: Number(id) }));
});
```

### Response Status Code Handling

The generator uses the first response status code (sorted alphabetically):

- **200-299**: Returns JSON response with mock data
- **204/205**: Returns `HttpResponse(null, { status: 204 })`
- **Other**: Returns appropriate response based on schema

### Request/Response Schema Matching

When request and response schemas match, the handler passes through the request body:

```typescript
// Same schema for request and response
http.put<{ id: string }, Partial<Post>, Post>(
  "*/posts/:id",
  async ({ params, request }) => {
    const { id } = params;
    const body = await request.json();
    return HttpResponse.json(body); // Pass through
  }
);
```

### Global Delay Handler

A global delay handler is positioned first to simulate network latency:

```typescript
export const delayHandler = http.all("*", async () => {
  await delay(1000);
});

export const handlers = [delayHandler, ...postHandlers];
```

## Project Structure

```
scripts/
├── generate-msw.ts                    # Main CLI entry point
└── generate-msw/
    ├── types.ts                       # TypeScript interfaces
    ├── string-utils.ts                # String manipulation utilities
    ├── parser.ts                      # OpenAPI parsing logic
    ├── mock-factory.ts                # Mock factory generation
    ├── handler-generator.ts           # MSW handler generation
    ├── code-generator.ts              # File content generation
    └── config-loader.ts               # Config file loader

src/
└── mocks/
    ├── post.ts                        # Post schema handlers & mocks
    └── handlers.ts                    # Central export with delay

generate-msw.config.ts                 # Configuration file
```

## Customizing Mocks

You can customize the generated mock data by editing the factory functions:

```typescript
export const createPost = (overrides: Partial<Post> = {}): Post => ({
  id: "",
  title: "Default Title", // Custom default
  body: "Default Body", // Custom default
  userId: "",
  ...overrides,
});

export const createPosts = (length = 3): Post[] =>
  Array.from({ length }, (_, i) =>
    createPost({
      id: String(i + 1),
      title: `Post ${i + 1}`, // Custom titles
    })
  );
```

## Handler Naming

Handlers are named based on:

1. **operationId** if present in OpenAPI spec (e.g., `GetPosts` → `getPostsHandler`)
2. **Path + Method** if no operationId (e.g., `GET /posts/{id}` → `getPostsIdHandler`)

## OpenAPI Support

The generator supports:

- OpenAPI 3.0.x specifications
- All HTTP methods (GET, POST, PUT, PATCH, DELETE)
- Path parameters with type information (`string`, `number`, `integer`)
- Schema references (`$ref`)
- Request and response body schemas
- Multiple response status codes
- Path-level and operation-level parameters

## Integration with MSW

After generating handlers, import them in your MSW setup:

```typescript
// src/mocks/browser.ts
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

export const worker = setupWorker(...handlers);
```

## Tips

- Run `npm run generate:msw` whenever your OpenAPI spec changes
- Customize mock data manually after generation - files will be overwritten on regeneration
- Adjust the delay in `handlers.ts` for faster/slower network simulation
- Use the mock factories in tests for consistent test data
- Individual handlers can be imported directly: `import { getPostsHandler } from './mocks/post'`
- Update `generate-msw.config.ts` paths if you change project structure

## Requirements

- Node.js 18+
- TypeScript with ES modules
- MSW 2.x
- An OpenAPI 3.0.x specification file
- Generated TypeScript types from OpenAPI (e.g., via Orval)

## Troubleshooting

### Config file not found

Ensure `generate-msw.config.ts` exists in your project root with the correct export:

```typescript
export default {
  openApiPath: "openapi.json",
  typesDir: "../generated/jSONPlaceholder",
};
```

### Type imports not working

Verify the `typesDir` path in your config is correct relative to the `src/mocks/` directory.

### Handlers not grouped as expected

Handlers are grouped by response schema, not tags. Endpoints with no schema or different schemas will be in separate files.
