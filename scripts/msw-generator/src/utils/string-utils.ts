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
