import { toCamelCase, toPascalCase } from "./string-utils.js";
import type { OpenAPISchema } from "./types.js";

export function generateSchemasFile(
  schemas: Record<string, OpenAPISchema>,
  tsTypesPath: string
): string {
  const schemaEntries = Object.entries(schemas);

  // Filter out enum schemas - they don't need schema objects
  const objectSchemas = schemaEntries.filter(([_, schema]) => !schema.enum);

  // Collect all type names that need to be imported (only object types)
  const typeNames = objectSchemas.map(([schemaName]) =>
    toPascalCase(schemaName)
  );

  const typeImports =
    typeNames.length > 0
      ? `import type { ${typeNames.join(", ")} } from "${tsTypesPath}";`
      : "";

  const schemaExports = objectSchemas
    .map(([schemaName]) => {
      const camelName = toCamelCase(schemaName);
      const pascalName = toPascalCase(schemaName);
      return `export const ${camelName}Schema = createSchema<${pascalName}>();`;
    })
    .join("\n");

  return `/**
 * Generated Standard Schema V1 definitions for @msw/data collections
 * These schemas define the structure and validation of mock data entities
 */
${typeImports}

export function createSchema<T>() {
  return {
    "~standard": {
      version: 1,
      vendor: "msw-generator",
      validate: (value: unknown) => {
        if (typeof value !== "object" || value === null) {
          return { issues: [{ message: "Expected an object" }] };
        }
        return { value: value as T };
      },
      types: {} as { input: T; output: T },
    },
  } as const;
}

${schemaExports}
`;
}
