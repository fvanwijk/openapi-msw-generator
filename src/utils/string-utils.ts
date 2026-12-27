import path from 'node:path';

/**
 * Converts a string to camelCase.
 * Examples:
 * - "hello-world" → "helloWorld"
 * - "foo_bar" → "fooBar"
 * - "my-api-key" → "myApiKey"
 */
export function toCamelCase(str: string): string {
  return str
    .replace(/[-_\s]+(.)?/g, (_, char) => (char ? char.toUpperCase() : ''))
    .replace(/^[A-Z]/, (char) => char.toLowerCase());
}

/**
 * Converts a string to PascalCase.
 * Examples:
 * - "hello-world" → "HelloWorld"
 * - "foo_bar" → "FooBar"
 * - "my-api-key" → "MyApiKey"
 */
export function toPascalCase(str: string): string {
  const camel = toCamelCase(str);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

/**
 * Converts a string to kebab-case.
 * Examples:
 * - "helloWorld" → "hello-world"
 * - "FooBar" → "foo-bar"
 * - "myAPIKey" → "my-api-key"
 */
export function toKebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

/**
 * Converts a path parameter format.
 * Examples:
 * - "{id}" → ":id"
 * - "{userId}" → ":userId"
 */
export function convertPathParams(path: string): string {
  return path.replace(/\{([^}]+)\}/g, ':$1');
}

/**
 * Extracts path parameters from a path.
 * Examples:
 * - "/posts/{id}" → ["id"]
 * - "/users/{userId}/posts/{postId}" → ["userId", "postId"]
 */
export function extractPathParams(path: string): string[] {
  const matches = path.matchAll(/[{:]([^}/]+)[}]?/g);
  return Array.from(matches, (m) => m[1]);
}

/**
 * Normalizes a schema name to be a valid TypeScript identifier.
 * Removes periods to create a clean PascalCase name.
 * Examples:
 * - "Api.Posts.Replies.GetById.Response" → "ApiPostsRepliesGetByIdResponse"
 * - "user.profile" → "userProfile"
 */
export function normalizeSchemaName(name: string): string {
  return name.replace(/\.+(.)?/g, (_, char) => (char ? char.toUpperCase() : ''));
}

/**
 * Naming Conventions
 * ===================
 * These helpers ensure consistent naming across the generated codebase:
 * - Config files: Named after path group identifier (e.g., "posts-replies.ts")
 * - Factory functions: PascalCase schema name with "create" prefix (e.g., "createPost")
 * - Collection variables: camelCase schema name with "Collection" suffix (e.g., "postCollection")
 * - Schema variables: camelCase schema name with "Schema" suffix (e.g., "postSchema")
 */

/**
 * Generates a config file name from a path group identifier.
 * Path group identifiers are already in camelCase format.
 * Examples:
 * - "posts" → "posts.ts"
 * - "postsReplies" → "postsReplies.ts"
 * - "usersPostsCommentAttachment" → "usersPostsCommentAttachment.ts"
 */
export function getConfigFileName(pathGroupIdentifier: string): string {
  return `${pathGroupIdentifier}.ts`;
}

/**
 * The seed file next to a config file, e.g. "posts.ts" → "posts.seed.ts"
 */
export function getSeedFileName(configFileName: string): string {
  return configFileName.replace(/\.ts$/, '.seed.ts');
}

/**
 * Generates a factory function name from a schema name.
 * Examples:
 * - "Post" → "createPost"
 * - "ApiPostsGetResponse" → "createApiPostsGetResponse"
 */
export function getFactoryFunctionName(schemaName: string): string {
  return `create${toPascalCase(schemaName)}`;
}

/**
 * Generates a collection variable name from a schema name.
 * Examples:
 * - "Post" → "postCollection"
 * - "ApiPostsGetResponse" → "apiPostsGetResponseCollection"
 */
export function getCollectionName(schemaName: string): string {
  return `${toCamelCase(schemaName)}Collection`;
}

/**
 * Generates a schema variable name from a schema name.
 * Examples:
 * - "Post" → "postSchema"
 * - "ApiPostsGetResponse" → "apiPostsGetResponseSchema"
 */
export function getSchemaVariableName(schemaName: string): string {
  return `${toCamelCase(schemaName)}Schema`;
}

/**
 * Generates the import specifier for a file, with forward slashes also on Windows.
 * Examples:
 * - ("src/mocks/config", "src/generated/api.ts") → "../../generated/api.ts"
 * - ("src/api", "src/api/types.ts") → "./types.ts"
 */
export function getImportPath(fromDir: string, filePath: string): string {
  const relativePath = path.relative(fromDir, filePath).replaceAll('\\', '/');
  return relativePath.startsWith('../') ? relativePath : `./${relativePath}`;
}

/**
 * Generates the name of the type of the items in a collection.
 * Examples:
 * - "Post" → "PostCollectionItem"
 */
export function getCollectionItemTypeName(schemaName: string): string {
  return `${toPascalCase(schemaName)}CollectionItem`;
}

/**
 * Generates the name of the function that creates a seeded collection item.
 * Examples:
 * - "Post" → "seedPost"
 */
export function getSeedFunctionName(schemaName: string): string {
  return `seed${toPascalCase(schemaName)}`;
}

/**
 * Generates a handler function name from method and resource.
 * Examples:
 * - ("get", "posts") → "getPostsHandler"
 * - ("post", "posts-replies") → "postPostsRepliesHandler"
 */
export function getHandlerName(method: string, resourceName: string): string {
  const camelResource = toCamelCase(resourceName);
  return `${method}${toPascalCase(camelResource)}Handler`;
}

/**
 * Generates a mapper function name for a specific purpose.
 * Examples:
 * - "collection" → "mapToCollectionItem"
 * - "query" → "mapToQueryCondition"
 */
export function getMapperFunctionName(purpose: 'collection' | 'query'): string {
  if (purpose === 'collection') {
    return 'mapToCollectionItem';
  }
  return 'mapToQueryCondition';
}
