# MSW Handler Generator - Complete Rewrite Specification

## Overview

Create a new, clean MSW (Mock Service Worker) handler generator from scratch that generates TypeScript code for mocking REST APIs based on OpenAPI 3.0 specifications. The generator should be modular, testable, and use a model-first approach with TypeScript template literals for code generation.

## Project Structure

```
scripts/
└── msw-generator/
    ├── src/
    │   ├── index.ts                    # CLI entry point
    │   ├── cli.ts                      # CLI argument parsing
    │   ├── config/
    │   │   ├── loader.ts               # Config file loading
    │   │   ├── types.ts                # Config type definitions
    │   │   └── types.test.ts           # Tests for config types
    │   ├── parser/
    │   │   ├── openapi-parser.ts       # Parse OpenAPI spec
    │   │   ├── openapi-parser.test.ts  # Tests for OpenAPI parser
    │   │   ├── path-grouper.ts         # Group paths into collections
    │   │   ├── path-grouper.test.ts    # Tests for path grouper
    │   │   ├── schema-analyzer.ts      # Analyze schemas and dependencies
    │   │   ├── schema-analyzer.test.ts # Tests for schema analyzer
    │   │   └── types.ts                # Parser type definitions
    │   ├── model/
    │   │   ├── builder.ts              # Build complete generation model
    │   │   ├── types.ts                # Model type definitions
    │   │   ├── validator.ts            # Validate model completeness
    │   │   └── validator.test.ts       # Tests for model validator
    │   ├── generator/
    │   │   └── file-generator.ts       # Generate all files from model
    │   ├── templates/
    │   │   ├── handler.ts              # Template functions for handlers
    │   │   ├── config.ts               # Template functions for config
    │   │   ├── schema.ts               # Template functions for schemas
    │   │   ├── main.ts                 # Template functions for main
    │   │   ├── helpers.ts              # Template helper functions
    │   │   └── helpers.test.ts         # Tests for template helpers
    │   └── utils/
    │       ├── string-utils.ts         # String transformation utilities
    │       └── string-utils.test.ts    # Tests for string utilities
    ├── package.json
    ├── tsconfig.json
    ├── vitest.config.ts
    └── README.md
```

## Core Principles

### 1. Model-First Approach

Before generating any files, build a complete model that represents:

- All path groups (collections) and their handlers
- All schemas and their dependencies
- All config files to be generated
- Import relationships between files
- Exact file names and paths

This makes the generation predictable and testable. The model should be validated before any file generation starts.

### 2. Template-Based Generation

Use TypeScript template literal functions for all code generation. This provides type safety, IDE support, and keeps logic close to output format while maintaining clean separation of concerns through dedicated template modules.

### 3. Modularity

Each component has a single responsibility:

- Parser: Extract data from OpenAPI spec
- Model Builder: Transform parsed data into generation model
- Generator: Produce files from model using templates
- No circular dependencies between modules

### 4. Testability

All business logic should be unit testable without file system operations. Use dependency injection and mocking where needed.

## Naming Conventions

### Consistent CamelCase Architecture

All generated files and identifiers use **camelCase** for consistency:

**Path Group Identifiers:**

- Generated from REST resource paths (e.g., `/api/posts/comments` → `postsComments`)
- Already camelCase from `pathToIdentifier()` function
- No conversion needed when creating file names

**File Names:**

- Handler files: `postsComments.ts`, `postsAuthor.ts`
- Config files: `postsComments.ts`, `postsAuthor.ts`
- Match path group identifiers directly with `.ts` extension

**Helper Functions (in `string-utils.ts`):**

- `getConfigFileName(id)`: `"postsReplies"` → `"postsReplies.ts"`
- `getFactoryFunctionName(name)`: `"Post"` → `"createPost"`
- `getCollectionName(name)`: `"Post"` → `"postCollection"`
- `getSchemaVariableName(name)`: `"Post"` → `"postSchema"`
- `getHandlerName(method, resource)`: `("get", "posts")` → `"getPostsHandler"`

**Schema Names:**

- Schema names from OpenAPI are normalized to remove periods and used as PascalCase
- Example: `"Api.Posts.Replies.Response"` → `"ApiPostsRepliesResponse"`
- Used for TypeScript types, factory function names, collections, etc.

## Configuration

### Config File (`generate-msw.config.ts`)

```typescript
export default {
  // Required
  openApiPath: string;              // Path to OpenAPI spec
  tsTypesPath: string;              // Path to generated TypeScript types

  // Optional
  baseUrl?: string;                 // Base URL prefix (default: '*')
  globalDelay?: boolean | number;   // Delay configuration (default: true)
  clean?: boolean;                  // Clean generated/ before run (default: false)
  force?: boolean;                  // Overwrite config files (default: false)
  postHooks?: string[];             // Commands to run after generation
};
```

### CLI Options

All config options can be overridden via CLI:

- `--openApiPath <path>`
- `--tsTypesPath <path>`
- `--baseUrl <url>`
- `--globalDelay <true|false|number>`
- `--clean`
- `--force` / `-f`
- `--postHook <command>` (multiple allowed)
- `--help` / `-h`

## Path Grouping Logic

### Rules

Handlers are grouped by path into collections based on REST resource patterns:

1. **Collection paths** (e.g., `/posts`, `/users`): Keep as-is
2. **Item paths** (e.g., `/posts/:id`, `/users/{id}`): Group with collection
3. **Sub-resources** (e.g., `/posts/:id/comments`): Separate group
4. **POST requests**: Always keep the full path (creates new resources)
5. **GET/PUT/PATCH/DELETE with trailing param**: Group with collection (remove trailing param)

### Examples

```typescript
// Collection group: /posts
'/posts'                    GET    → /posts
'/posts'                    POST   → /posts
'/posts/{id}'               GET    → /posts (grouped)
'/posts/{id}'               PUT    → /posts (grouped)
'/posts/{id}'               PATCH  → /posts (grouped)
'/posts/{id}'               DELETE → /posts (grouped)

// Separate group: /posts/{id}/author (sub-resource)
'/posts/{id}/author'        GET    → /posts/{id}/author
'/posts/{id}/author'        PUT    → /posts/{id}/author

// Collection group: /posts/{id}/comments
'/posts/{id}/comments'       GET    → /posts/{id}/comments
'/posts/{id}/comments'       POST   → /posts/{id}/comments
'/posts/{id}/comments/{commentId}'  GET → /posts/{id}/comments (grouped)
```

### File Naming

Convert path groups to file names by:

1. Remove leading slash
2. Remove all path parameters (`{id}`, `:id`)
3. Replace `/` with `-`
4. Convert to camelCase

Examples:

- `/posts` → `posts.ts`
- `/posts/{id}/comments` → `postsComments.ts`
- `/posts/{id}/author` → `postsAuthor.ts`

## Schema Handling

### Schema Name Normalization

OpenAPI schemas often contain periods (`.`) in their names, especially in enterprise APIs (e.g., `Api.Posts.Replies.GetById.Response`). These periods must be removed to create valid TypeScript identifiers.

**Normalization Process:**

1. **Parse Time**: When extracting schema names from `$ref` paths like `#/components/schemas/Api.Posts.Replies.GetById.Response`, periods are removed immediately
2. **Result**: `Api.Posts.Replies.GetById.Response` → `ApiPostsRepliesGetByIdResponse`

**Application Across System:**

The normalized schema name is consistently used for:

- **Factory function names** (PascalCase): `createApiPostsRepliesGetByIdResponse()`
- **Collection variable names** (camelCase + "Collection"): `apiPostsRepliesGetByIdResponseCollection`
- **Config file names** (camelCase + ".ts"): Uses path group identifier (e.g., `posts-replies.ts` not schema name)
- **Schema variable names** (camelCase + "Schema"): `apiPostsRepliesGetByIdResponseSchema`
- **TypeScript type names** (PascalCase, as generated by Orval): `ApiPostsRepliesGetByIdResponse`

**Config File Naming:**

Config files are named after the **path group identifier** in camelCase, not the schema name:

- Path: `/api/posts/comments` → Config file: `postsComments.ts`
- Path: `/api/users` → Config file: `users.ts`
- This ensures one config file per REST resource group, matching the handler file structure

**Example Transformation:**

```
OpenAPI Schema Name: "Api.Posts.Comments.PostRequest"
Path Group: "/api/posts/comments" → identifier: "postsComments"

After Normalization: "ApiPostsCommentsPostRequest"

Used As:
- Type: ApiPostsCommentsPostRequest (from orval-generated types)
- Factory: createApiPostsCommentsPostRequest()
- Collection: apiPostsCommentsPostRequestCollection
- Schema: apiPostsCommentsPostRequestSchema
- Config File: src/mocks/config/postsComments.ts (from path group)
- Handler File: src/mocks/generated/postsComments.ts
- Handler Import: from '../config/postsComments.ts'
```

**Important Notes:**

- Normalization happens once at parse time in `normalizeSchemaName()`
- All downstream code uses the normalized name consistently
- Assumes Orval (or other TypeScript generator) also removes periods from type names
- Schema map keys use the normalized name for lookups
- Property `$ref` lookups also use normalized names

### Schema Types

1. **Object schemas**: Schemas with `type: "object"` and `properties`
2. **Primitive schemas**: Schemas with primitive types (string, number, boolean)
3. **Binary schemas**: Schemas with `type: "string"` and `format: "binary"` (generates `Blob`)
4. **Array schemas**: Schemas with `type: "array"` and `items`
5. **Enum schemas**: Schemas with `enum` property

### Schema Categories

1. **Response schemas**: Used in response bodies
2. **Request schemas**: Used in request bodies
3. **Shared schemas**: Referenced by multiple schemas (inline if used once)

### Dependency Analysis

For each schema:

1. Find all `$ref` references
2. Recursively collect dependencies
3. Track usage count for each schema
4. Schemas used 2+ times → factories.ts
5. Schemas used once → inlined in parent config file

### Config File Generation

Generate config files only for:

1. Response schemas (always)
2. Request schemas used for collections (POST-only endpoints)
3. Shared schemas (used by multiple schemas)

Do NOT generate config for:

- Request-only schemas not used for collections
- Primitive/binary schemas without properties
- Schemas that are only used as inline dependencies

## Generated Files

### Directory Structure

```
src/mocks/
├── generated/
│   ├── schemas.ts              # MSW Data StandardSchemaV1 schemas
│   ├── handlers.ts             # Main export with delay handler
│   ├── posts.ts                # Handlers for /posts collection
│   ├── postsComments.ts        # Handlers for /posts/{id}/comments
│   └── ...
├── config/
│   ├── post.ts                 # Factory for Post schema (editable)
│   ├── comment.ts              # Factory for Comment schema (editable)
│   ├── factories.ts               # Factories for shared dependencies (editable)
│   └── ...
└── browser.ts                  # MSW setup (manual, not generated)
```

### 1. Handler Files (`generated/{path}.ts`)

Each path group generates a handler file containing:

- Imports (types, schemas, config factories)
- Collection initialization (MSW Data)
- HTTP handlers (GET, POST, PUT, PATCH, DELETE)
- Handler exports array

**Features:**

- Type-safe handlers with proper generics (`http.get<PathParams, RequestBody, ResponseBody>`)
- Collection creation using `factory({ schema: schemaObject })` from `@msw/data`
- Import Standard Schema V1 schemas from `./schemas.ts`
- Collection-based CRUD operations using `mapToCollectionItem`
- Path parameter type conversion via `mapToQueryCondition`
- Proper status codes (200, 201, 204, 404)
- BaseUrl prefix on all paths (defaults to `*` if not specified in config)
- Handler names use singular form for item routes (e.g., `getPostHandler` not `getPostsHandler`)

**Template considerations:**

- Import `Collection` named export from `@msw/data` (NOT `@mswjs/data` - that's the wrong package!)
- Import schema from `./schemas.ts` (e.g., `postSchema`)
- Import factory function from config (e.g., `createPost`)
- Create collection at top of file: `const postCollection = new Collection({ schema: postSchema });`
- Preseed collection with 3 items: `postCollection.createMany(3, (i) => createPost({ id: String(i + 1) }, i));`
  - Use `String(i + 1)` for string ID fields, `i + 1` for number ID fields
  - Omit ID override if schema has no `id` field
- Combine related imports from the same file into a single import statement (e.g., `import { createPost, mapToCollectionItem, mapToQueryCondition } from '../config/post.js'`)
- Combine `params` and `request` into single destructure: `async ({ params, request })` not `async ({ params }, { request })`
- Use empty parameters for handlers with no params or request: `async ()` not `async ({})`
- Use collection for all item routes (PUT, PATCH, DELETE with path params)
- DELETE handlers must actually delete from collection: `postCollection.delete({ where: condition })`
- Use `mapToCollectionItem(body, params)` in POST/PUT/PATCH handlers
- Handle handlers without schemas (no-content responses)
- Support array vs single item responses
- POST-only collections use request schema for collection
- All handler paths must include baseUrl prefix (e.g., `'*/posts'` not `'/posts'`)

### 2. Config Files (`config/{identifier}.ts`)

Each path group generates a config file named after the group identifier containing:

Factory function: `export function create{Schema}(overrides?: Partial<T>, _i?: number): T`

- Only generated for object types (not for enums)
- All factory functions accept `_i` parameter for consistency
- Collection mapper: `export function mapToCollectionItem<TBody, TParams>(body: TBody, _params?: TParams): T`
- Type converter: `export function mapToQueryCondition(params: PathParams): Condition<T>`
- Inline dependency factories (if used once, also exported)

**File Naming:**

- Config files use the path group identifier: `posts.ts`, `posts-replies.ts`
- This ensures one config file per REST resource, matching the handler file name
- Example: `/api/posts/replies` → `posts-replies.ts`

**Features:**

- All factory functions are exported (no inline/private factories)
- Properties in factory functions are sorted alphabetically
- Index parameter naming:
  - Use `i` when the parameter is used (factory calls $ref properties)
  - Use `_i` when the parameter is unused (no $ref properties)
- Default values based on schema properties:
  - **Property type resolution**: Recursively traverse `oneOf` unions and `type` arrays to find non-null primitive/enum/$ref values
    - `{ type: ["null", "number"] }` → use `number` type, default to `0`
    - `{ oneOf: [{ type: "null" }, { type: "boolean" }] }` → use `boolean` type, default to `false`
    - `{ oneOf: [{ type: "null" }, { $ref: "#/components/schemas/Status" }] }` → use `$ref`, call factory function
    - Nested oneOf structures are resolved recursively until a valid type is found
  - **Primitive types**:
    - `string`: Property name as value (e.g., `title: 'title'`)
    - `number`/`integer`: `0` (or index `i` if provided)
    - `boolean`: `false`
    - `date-time`/`date`: `new Date().toISOString()`
    - `binary`: `new Blob()`
  - **Reference types**:
    - Object $refs: call factory function with `{}` (e.g., `author: createComment({}, i)`)
    - Enum $refs: use the first enum value directly (e.g., `status: 'draft'`)
  - **Inline enums**: first enum value (e.g., `'draft'`)
  - **$ref to enum**: first enum value (e.g., `status: 'draft'`)
  - **Arrays**:
    - Array of object $refs: single-item array (e.g., `comments: [createComment({}, i)]`)
    - Array of enum $refs: single-item array with first value (e.g., `tags: ['draft']`)
    - Empty arrays for primitive types: `[]`
- Factory function names use PascalCase (e.g., `createPost`, `createComment`)
- Collection item mapping for POST/PUT/PATCH operations
- Path parameter type conversion (string ↔ number)
- Overrides support for customization

**Collection Item Mapping:**

The `mapToCollectionItem` function allows users to customize how request bodies and path parameters are mapped to collection items. This is essential for handlers that modify collections (POST/PUT/PATCH), enabling users to merge path parameter data (like IDs) into the collection item:

```typescript
export function mapToCollectionItem<TBody = Partial<Schema>>(
  body: TBody,
  _params?: PathParams,
): Schema {
  return createSchema(body as Partial<Schema>);
  // Users can customize to merge params:
  // return createSchema({ ...body, postId: params?.postId });
}
```

**Special cases:**

- Primitive schemas: Simple default value return
- Binary schemas: Return `new Blob()`
- Enum schemas: Return first enum value
- Array schemas: Generate array with 3 items by default

### 3. Schema File (`generated/schemas.ts`)

Generates Standard Schema V1 definitions for use with MSW Data collections:

```typescript
/**
 * Generated Standard Schema V1 definitions for @msw/data collections
 * These schemas define the structure and validation of mock data entities
 */
import type { Post, Comment } from '../../generated/placeholderApi.ts';

export function createSchema<T>() {
  return {
    '~standard': {
      types: {} as { input: T; output: T },
      validate: (value: unknown) => {
        if (typeof value !== 'object' || value === null) {
          return { issues: [{ message: 'Expected an object' }] };
        }
        return { value: value as T };
      },
      vendor: 'msw-generator',
      version: 1,
    },
  } as const;
}

export const postSchema = createSchema<Post>();
export const commentSchema = createSchema<Comment>();
```

**Features:**

- Generic `createSchema<T>()` helper function exported for reuse
- Named schema exports for each collection schema (e.g., `postSchema`, `commentSchema`)
- Proper type imports from tsTypesPath
- Standard Schema V1 compliant format for @msw/data
- Handler files import these schemas and create collections with `factory({ post: postSchema })`

### 4. Shared File (`config/factories.ts`)

Contains factory functions for schemas used by multiple other schemas:

- Same structure as regular config files
- Exported for reuse across config files
- Only generated if there are shared schemas

### 5. Main Handler File (`generated/handlers.ts`)

Aggregates all handlers:

- Optional global delay handler (based on config)
- Imports all handler arrays
- Single exported `handlers` array

## Complete Example

This example shows a complete input OpenAPI spec and all generated output files for a simple CRUD API.

### Input: OpenAPI Specification (`openapi.json`)

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "Posts API",
    "version": "1.0.0"
  },
  "paths": {
    "/posts": {
      "get": {
        "operationId": "getPosts",
        "responses": {
          "200": {
            "description": "Success",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": { "$ref": "#/components/schemas/Post" }
                }
              }
            }
          }
        }
      },
      "post": {
        "operationId": "createPost",
        "requestBody": {
          "content": {
            "application/json": {
              "schema": { "$ref": "#/components/schemas/Post" }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Created",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/Post" }
              }
            }
          }
        }
      }
    },
    "/posts/{id}": {
      "get": {
        "operationId": "getPost",
        "parameters": [
          { "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "responses": {
          "200": {
            "description": "Success",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/Post" }
              }
            }
          }
        }
      },
      "put": {
        "operationId": "updatePost",
        "parameters": [
          { "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "requestBody": {
          "content": {
            "application/json": {
              "schema": { "$ref": "#/components/schemas/Post" }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Success",
            "content": {
              "application/json": {
                "schema": { "$ref": "#/components/schemas/Post" }
              }
            }
          }
        }
      },
      "delete": {
        "operationId": "deletePost",
        "parameters": [
          { "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "responses": {
          "204": { "description": "No Content" }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Post": {
        "type": "object",
        "required": ["id", "title", "body"],
        "properties": {
          "id": { "type": "string" },
          "title": { "type": "string" },
          "body": { "type": "string" },
          "userId": { "type": "number" }
        }
      }
    }
  }
}
```

### Input: TypeScript Types (`types.ts`)

```typescript
export interface Post {
  id: string;
  title: string;
  body: string;
  userId?: number;
}
```

### Output: Handler File (`src/mocks/generated/posts.ts`)

```typescript
import type { Post } from '../../generated/api-types.ts';
import { HttpResponse, http } from 'msw';
import { Collection } from '@msw/data';
import { postSchema } from './schemas.ts';
import { createPost, mapToCollectionItem, mapToQueryCondition } from '../config/post.ts';

const postCollection = new Collection({ schema: postSchema });
postCollection.createMany(3, (i) => createPost({ id: String(i + 1) }, i));

export const getPostsHandler = http.get<never, never, Post[]>('*/posts', async () => {
  const items = postCollection.findMany((q) => q.where({}));
  return HttpResponse.json(items);
});

export const postPostsHandler = http.post<never, Post, Post>('*/posts', async ({ request }) => {
  const body = await request.json();
  const created = await postCollection.create(mapToCollectionItem(body));
  return HttpResponse.json(created, { status: 201 });
});

export const getPostHandler = http.get<{ id: string }, never, Post>(
  '*/posts/:id',
  async ({ params }) => {
    const item = postCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    if (!item) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(item);
  },
);

export const putPostHandler = http.put<{ id: string }, Post, Post>(
  '*/posts/:id',
  async ({ params, request }) => {
    const body = await request.json();
    const result = await postCollection.update((q) => q.where(mapToQueryCondition(params)), {
      data(item) {
        const updated = mapToCollectionItem(body, params);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        item = updated;
      },
    });
    if (!result) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(mapToCollectionItem(body, params));
  },
);

export const deletePostHandler = http.delete<{ id: string }, never, never>(
  '*/posts/:id',
  async ({ params }) => {
    const result = await postCollection.delete((q) => q.where(mapToQueryCondition(params)));
    if (!result) {
      return new HttpResponse(null, { status: 404 });
    }
    return new HttpResponse(null, { status: 204 });
  },
);

export const postsHandlers = [
  getPostsHandler,
  postPostsHandler,
  getPostHandler,
  putPostHandler,
  deletePostHandler,
];
```

### Output: Config File (`src/mocks/config/post.ts`)

```typescript
import type { Post } from '../../generated/api-types.ts';
import type { Condition } from '@msw/data';

export function createPost(overrides?: Partial<Post>, _i?: number): Post {
  return {
    id: 'id',
    title: 'title',
    body: 'body',
    userId: 0,
    ...overrides,
  };
}

export function mapToCollectionItem<
  TBody = Partial<Post>,
  TParams extends Record<string, string> = Record<string, string>,
>(body: TBody, _params?: TParams): Post {
  return createPost(body as Partial<Post>);
  // Customize this function to merge path params into the collection item:
  // return createPost({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: PathParams): Condition<Post> {
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return id ? { id } : {};
}
```

### Output: Schema File (`src/mocks/generated/schemas.ts`)

```typescript
/**
 * Generated Standard Schema V1 definitions for @msw/data collections
 * These schemas define the structure and validation of mock data entities
 */
import type { Post } from '../../generated/api-types.ts';

export function createSchema<T>() {
  return {
    '~standard': {
      types: {} as { input: T; output: T },
      validate: (value: unknown) => {
        if (typeof value !== 'object' || value === null) {
          return { issues: [{ message: 'Expected an object' }] };
        }
        return { value: value as T };
      },
      vendor: 'msw-generator',
      version: 1,
    },
  } as const;
}

export const postSchema = createSchema<Post>();
```

### Output: Main Handlers File (`src/mocks/generated/handlers.ts`)

```typescript
import { delay } from 'msw';
import { postsHandlers } from './posts.ts';

const delayHandler = delay();

export const handlers = [delayHandler, ...postsHandlers];
```

**Key Points from Example:**

1. **Path grouping**: `/posts` and `/posts/{id}` are grouped into single `posts.ts` file
2. **Collection usage**: All handlers use `postCollection` created from `postSchema`
3. **Query builder pattern**: All collection operations use `(q) => q.where(condition)` callbacks
4. **Async operations**: `create`, `update`, and `delete` are properly awaited
5. **Data mutation**:
   - PUT uses `item = updated` (full replacement) with eslint-disable-next-line
   - PATCH uses `Object.assign(item, updated)` (partial update)
6. **Type safety**:
   - Proper MSW generics `<PathParams, RequestBody, ResponseBody>`
   - No type cast on `request.json()` since handler already has generic types
7. **Condition type**: `mapToQueryCondition` returns `Condition<Post>` for type safety
8. **PascalCase schemas**: Schema generics use `createSchema<Post>()` not `<post>()`
9. **Correct package**: Uses `@msw/data` with `Collection` named export
10. **Handler exports**: Individual handlers and array export for flexibility
11. **Simplified operations**:
    - No separate `.findFirst()` checks before update/delete
    - Check result of update/delete operations for 404 responses
    - Inline `mapToQueryCondition()` and `mapToCollectionItem()` calls

## Model Definition

### Generation Model Types

```typescript
interface GenerationModel {
  config: ResolvedConfig;
  openApiSpec: OpenAPISpec;

  // Path groups
  pathGroups: PathGroup[];

  // Schemas
  schemas: SchemaMap;
  usedSchemas: Set<string>;
  sharedSchemas: Set<string>;

  // Files to generate
  files: {
    handlers: HandlerFile[];
    configs: ConfigFile[];
    schemas: SchemaFile;
    main: MainFile;
  };

  // Metadata
  imports: ImportGraph;
  dependencies: DependencyGraph;
}

interface PathGroup {
  key: string; // Group key (e.g., "/posts")
  identifier: string; // File/export name (e.g., "posts")
  fileName: string; // File name (e.g., "posts.ts")
  handlers: HandlerModel[];
  primarySchema?: string; // Schema for collection
  pathParams: PathParam[];
  needsMapToQuery: boolean;
}

interface HandlerModel {
  name: string; // Handler name (e.g., "getPostsHandler")
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string; // Original path (e.g., "/posts/{id}")
  mswPath: string; // MSW path (e.g., "/posts/:id")
  operationId?: string;
  responseSchema?: string;
  requestSchema?: string;
  isArray: boolean;
  pathParams: PathParam[];
  statusCode: string;
  useCollection: boolean;
}

interface SchemaModel {
  name: string; // Schema name
  type: 'object' | 'primitive' | 'binary' | 'array' | 'enum';
  tsType: string; // TypeScript type name
  properties?: Record<string, PropertyModel>;
  dependencies: string[]; // Direct $ref dependencies
  usageCount: number; // How many schemas reference this
  category: 'response' | 'request' | 'shared';
  needsConfig: boolean; // Should generate config file
}

interface ConfigFile {
  fileName: string;
  schemas: SchemaModel[]; // Primary + inline dependencies
  imports: Import[];
  exports: Export[];
}

interface HandlerFile {
  fileName: string;
  pathGroup: PathGroup;
  imports: Import[];
  collection?: CollectionModel;
  handlers: HandlerModel[];
  exports: Export[];
}
```

## Generation Flow

### Phase 1: Parse

```typescript
// 1. Load config
const config = await loadConfig();

// 2. Parse OpenAPI spec
const openApiSpec = await parseOpenAPISpec(config.openApiPath);

// 3. Extract handlers and schemas
const { handlers, schemas } = parseOpenAPI(openApiSpec);

// 4. Group handlers by path
const pathGroups = groupHandlersByPath(handlers);
```

### Phase 2: Analyze

```typescript
// 5. Analyze schema dependencies
const schemaDependencies = analyzeSchemas(schemas, handlers);

// 6. Determine shared schemas (usage count >= 2)
const sharedSchemas = findSharedSchemas(schemaDependencies);

// 7. Calculate which schemas need config files
const configSchemas = determineConfigSchemas(schemas, handlers, pathGroups);
```

### Phase 3: Build Model

```typescript
// 8. Build complete generation model
const model = buildGenerationModel({
  config,
  openApiSpec,
  pathGroups,
  schemas,
  schemaDependencies,
  sharedSchemas,
  configSchemas,
});

// 9. Validate model
validateModel(model);

// 10. Log generation plan
logGenerationPlan(model);
```

### Phase 4: Generate

```typescript
// 11. Clean directories if needed
if (config.clean) {
  await cleanGeneratedDir();
}
if (config.clean && config.force) {
  await cleanConfigDir();
}

// 12. Generate files from model using templates
await generateFiles(model);

// 13. Run post hooks
if (config.postHooks) {
  await runPostHooks(config.postHooks);
}

// 14. Log summary
logSummary(model);
```

## Template System

### Template Helper Functions

Create utility functions in `templates/helpers.ts` for:

- `indent(code: string, spaces: number)`: Indent code blocks
- `joinLines(...lines: string[])`: Join lines with proper newlines
- `generateImports(imports: Import[])`: Generate import statements
- `generateTypeParams(params: TypeParam[])`: Generate generic type parameters
- `formatProperty(name: string, value: any, type: string)`: Format object properties

### Template Structure

Each template module exports focused template functions:

**handler.ts**:

- `generateHandler(model: HandlerModel): string` - Single HTTP handler
- `generateHandlerFile(file: HandlerFile): string` - Complete handler file

**collection.ts**:

- `generateCollection(model: CollectionModel): string` - Collection initialization

**config.ts**:

- `generateFactory(schema: SchemaModel): string` - Factory function
- `generateMapper(schema: SchemaModel): string` - mapToCollectionItem function
- `generateConverter(params: PathParam[]): string` - mapToQueryCondition function
- `generateConfigFile(file: ConfigFile): string` - Complete config file

**schema.ts**:

- `generateSchemaExport(schema: SchemaModel): string` - StandardSchemaV1 schema
- `generateSchemaFile(file: SchemaFile): string` - Complete schema file

**main.ts**:

- `generateMainFile(file: MainFile): string` - Main handler export file

## Import Path Calculation

**CRITICAL**: All imports must use correct relative paths with `.ts` extensions.

### Path Resolution

The `tsTypesPath` config option is **relative to project root**. Use Node's `path` module to calculate correct relative paths:

```typescript
import path from 'node:path';

// For handler files in src/mocks/generated/
const filePath = 'src/mocks/generated/posts.ts';
const fromDir = path.dirname(filePath);
const relativePath = path.relative(fromDir, config.tsTypesPath);
// Result: ../../generated/placeholderApi.ts

// For config files in src/mocks/config/
const configPath = 'src/mocks/config/post.ts';
const configDir = path.dirname(configPath);
const relativePath = path.relative(configDir, config.tsTypesPath);
// Result: ../../generated/placeholderApi.ts
```

**Rules:**

1. Always use `path.relative(fromDir, toPath)` - never hardcode `../../`
2. Always use `.ts` extension for TypeScript imports (from tsTypesPath)
3. Use `.ts` extension for ALL local imports (config, schema, handler files)
4. Calculate paths dynamically from file model properties, not hardcoded strings
5. Import path calculation should work regardless of actual file structure
6. NEVER convert `.ts` to `.js` - TypeScript imports should always end with `.ts`

## Type Safety

### Request/Response Generics

MSW handlers use generic types:

```typescript
http.get<PathParams, RequestBody, ResponseBody>(url, handler);
http.post<PathParams, RequestBody, ResponseBody>(url, handler);
```

Rules:

- No path params → `PathParams = never`
- No request body → `RequestBody = never`
- No response body → `ResponseBody = never`
- Arrays → `ResponseBody = Type[]`

### Path Parameter Conversion

Generate `mapToQueryCondition` that converts path parameters to correct types, **only including parameters that exist as properties in the collection schema**:

```typescript
// Example 1: Parameter matches schema property
export function mapToQueryCondition(params: PathParams): Condition<Comment> {
  const commentId = Array.isArray(params.commentId) ? params.commentId[0] : params.commentId;
  return { commentId: Number(commentId) };
}

// Example 2: No parameters match schema properties
export function mapToQueryCondition(_params: PathParams): Condition<Comment> {
  return {}; // Empty object, params prefixed with _ to mark unused
}
```

**Smart Parameter Filtering:**

1. Check which path parameters exist as properties in the collection schema
2. Only include matching parameters in the returned condition object
3. Convert parameter types based on OpenAPI schema (string → number for number/integer types)
4. If no parameters match, return empty object `{}` and prefix `_params` to mark as unused
5. This prevents runtime errors when querying collections that don't have certain path parameters as properties

## Error Handling

Handle edge cases gracefully:

1. Missing OpenAPI spec file
2. Invalid OpenAPI format
3. Missing required config options
4. Circular schema dependencies
5. File write permissions
6. Post hook failures

Provide clear error messages with context.

## Testing Strategy

### Unit Tests

Tests are colocated with their source files (e.g., `types.test.ts` next to `types.ts`).

1. **Config tests** (`config/types.test.ts`): Configuration resolution and validation
2. **Parser tests** (`parser/*.test.ts`): OpenAPI parsing, path grouping logic, schema analysis
3. **Model tests** (`model/validator.test.ts`): Model validation
4. **Template tests** (`templates/helpers.test.ts`): Helper functions (indent, generateImports, etc.)
5. **Utils tests** (`utils/string-utils.test.ts`): camelCase, PascalCase conversions

### Vitest Configuration

Configure Vitest to find colocated tests:

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

### Integration Tests

Integration tests are CRITICAL and must be created to catch real-world issues. These tests should be placed in `src/__tests__/integration.test.ts` and must include:

1. **Config Loading Tests**:

   - Test loading TypeScript config files (`.ts`)
   - Test loading JavaScript config files (`.js`)
   - Test merging CLI overrides with file config
   - Test error handling for missing config files
   - **IMPORTANT**: Must verify that built JS code can load TS config files using `tsx`

2. **End-to-End Generation**:

   - Full generation from minimal OpenAPI spec (posts CRUD)
   - Verify all expected files are created (handlers, schemas, configs)
   - Verify generated files contain expected content
   - Test nested resources (posts/:id/comments)
   - Test path parameter handling

3. **File Preservation**:

   - Test that config files are not overwritten without `force` flag
   - Test that `clean` flag removes generated/ directory
   - Test that `clean` + `force` removes both directories

4. **Post Hooks**:
   - Verify post hooks execute after generation
   - Test hook failure handling

**Setup Requirements**:

- Create temporary test output directory for each test
- Clean up after each test
- Use real OpenAPI specs (minimal but valid)
- Test against the compiled dist/ output, not source files
- Build the project before running integration tests if needed

**Why Integration Tests Matter**:
Integration tests catch issues that unit tests miss, such as:

- TypeScript config files not loading from built JavaScript
- Missing dependencies in production
- File system operations and permissions
- End-to-end workflow issues

### Test Fixtures

Create minimal OpenAPI specs for testing:

- Simple CRUD (posts)
- Nested resources (posts/:id/comments)
- Path parameters
- Request/response schemas
- Primitive/binary types
- Shared dependencies

## Migration from Old Generator

Since the old generator will remain in `scripts/generate-msw/`, document the differences:

1. **Config changes**: None (fully compatible)
2. **Generated output**: Same structure, cleaner code
3. **File organization**: Same paths
4. **Breaking changes**: None expected

## Success Criteria

The new generator should:

1. ✅ Generate identical output to the old generator for existing specs
2. ✅ Be easier to understand and maintain
3. ✅ Have >90% test coverage
4. ✅ Generate files 2x faster (model-first approach)
5. ✅ Handle all edge cases gracefully
6. ✅ Produce clean, formatted TypeScript code
7. ✅ Be fully documented

## Implementation Notes

### Template Literal Examples

```typescript
// templates/handler.ts
import { HandlerModel } from '../model/types';
import { indent, generateImports } from './helpers';

export function generateHandler(handler: HandlerModel): string {
  const { name, method, mswPath, responseSchema, requestSchema, pathParams } = handler;
  const hasParams = pathParams.length > 0;
  const needsRequest = ['post', 'put', 'patch'].includes(method) && requestSchema;

  // Combine params and request into single destructure
  let handlerParams = '';
  if (hasParams && needsRequest) {
    handlerParams = '{ params, request }';
  } else if (hasParams) {
    handlerParams = '{ params }';
  } else if (needsRequest) {
    handlerParams = '{ request }';
  } else {
    handlerParams = '()';
  }

  return `export const ${name} = http.${method}${
    hasParams ? `<{ ${pathParams.map((p) => `${p.name}: string`).join('; ')} }>` : ''
  }('${mswPath}', async (${handlerParams}) => {
  ${indent(
    responseSchema
      ? `const condition = mapToQueryCondition(params);
  const item = ${responseSchema}Collection.findFirst({ where: condition });
  if (!item) return new HttpResponse(null, { status: 404 });
  return HttpResponse.json(item);`
      : `return new HttpResponse(null, { status: 204 });`,
    2,
  )}
});`;
}

export function generateHandlerFile(file: HandlerFile): string {
  const imports = generateImports(file.imports);
  const collection = file.collection
    ? `const ${file.collection.name} = new Collection({ ${file.collection.schemaName}: ${file.collection.schemaVar} });`
    : '';
  const handlers = file.handlers.map((h) => generateHandler(h)).join('\n\n');
  const exports = `export const ${file.pathGroup.identifier}Handlers = [\n  ${file.handlers
    .map((h) => h.name)
    .join(',\n  ')}\n];`;

  return [imports, collection, handlers, exports].filter(Boolean).join('\n\n');
}
```

```typescript
// templates/helpers.ts
export function indent(code: string, spaces: number): string {
  const indentation = ' '.repeat(spaces);
  return code
    .split('\n')
    .map((line) => (line ? indentation + line : line))
    .join('\n');
}

export function generateImports(imports: Import[]): string {
  return imports
    .map((imp) => {
      if (imp.default) {
        return `import ${imp.default} from '${imp.from}';`;
      }
      const names = imp.named.join(', ');
      const importType = imp.isType ? 'import type' : 'import';
      return `${importType} { ${names} } from '${imp.from}';`;
    })
    .join('\n');
}

export function generateTypeParams(params: TypeParam[]): string {
  if (params.length === 0) return '';
  return `<${params
    .map((p) => `${p.name}${p.constraint ? ` extends ${p.constraint}` : ''}`)
    .join(', ')}>`;
}
```

### Model Validation

```typescript
function validateModel(model: GenerationModel): ValidationResult {
  const errors: string[] = [];

  // Check all imports are resolvable
  // Check no circular dependencies
  // Check all schemas are defined
  // Check all templates have required data

  return { valid: errors.length === 0, errors };
}
```

### Incremental Generation

Support incremental mode (future enhancement):

- Only regenerate changed path groups
- Preserve timestamps
- Track generation metadata

## Dependencies

```json
{
  "dependencies": {
    "command-line-args": "^6.0.1",
    "command-line-usage": "^7.0.3"
  },
  "devDependencies": {
    "@types/command-line-args": "5.2.3",
    "@types/command-line-usage": "5.0.4",
    "@types/node": "^20.0.0",
    "typescript": "^5.3.0",
    "vitest": "^1.0.0"
  }
}
```

**IMPORTANT**: The correct package is `@msw/data` (NOT `@mswjs/data`). The package `@mswjs/data` is incorrect and will not work. Always use `@msw/data` and import `Collection` as a named export:

```typescript
// ✅ CORRECT
import { Collection } from '@msw/data';
const collection = new Collection({ schema: mySchema });

// ❌ WRONG - DO NOT USE
import factory from '@mswjs/data';
const collection = factory({ schema });
```

## Reference Implementation

Use the current generator in `scripts/generate-msw/` as reference for:

- Business logic (path grouping, schema analysis)
- Edge cases already handled
- Expected output format
- Test cases

Key files to reference:

- `parser.ts` - Path grouping logic (`getResourceGroupKey`)
- `mock-factory.ts` - Factory generation patterns
- `handler-generator.ts` - Handler code structure
- `schema-generator.ts` - StandardSchemaV1 schema format
- `parser.test.ts` - Path grouping test cases

## Next Steps

1. Set up project structure and dependencies
2. Implement parser module (reuse path grouping logic)
3. Implement model builder with tests
4. Create template literal functions with helper utilities
5. Implement generators using template functions
6. Add comprehensive tests (including template function tests)
7. Compare output with old generator
8. Document differences and improvements
9. Add generation report feature
10. Optimize performance

Keep the old generator as reference and for comparison. Once the new generator is proven to work correctly and passes all tests, it can replace the old one.
