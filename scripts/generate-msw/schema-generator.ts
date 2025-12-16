import { toCamelCase, toPascalCase } from './string-utils.js';
import type { OpenAPISchema } from './types.js';

export function generateSchemasFile(
  schemas: Record<string, OpenAPISchema>,
  tsTypesPath: string,
  usedSchemas?: Set<string>,
): string {
  const schemaEntries = Object.entries(schemas);

  // Filter out enum schemas - they don't need schema objects
  // Also filter out unused schemas if usedSchemas set is provided
  const objectSchemas = schemaEntries.filter(
    ([schemaName, schema]) => !schema.enum && (!usedSchemas || usedSchemas.has(schemaName)),
  );

  // Collect all type names that need to be imported (only object types)
  const typeNames = objectSchemas.map(([schemaName]) => toPascalCase(schemaName)).toSorted();

  const schemaExports = objectSchemas
    .map(([schemaName]) => {
      const camelName = toCamelCase(schemaName);
      const pascalName = toPascalCase(schemaName);
      return `export const ${camelName}Schema = createSchema<${pascalName}>();`;
    })
    .join('\n');

  return `/**
 * Generated Standard Schema V1 definitions for @msw/data collections
 * These schemas define the structure and validation of mock data entities
 */
import type { ${typeNames.join(', ')} } from "${tsTypesPath}";

export function createSchema<T>() {
  return {
    "~standard": {
      types: {} as { input: T; output: T },
      validate: (value: unknown) => {
        if (typeof value !== "object" || value === null) {
          return { issues: [{ message: "Expected an object" }] };
        }
        return { value: value as T };
      },
      vendor: "msw-generator",
      version: 1,
    },
  } as const;
}

${schemaExports}
`;
}
