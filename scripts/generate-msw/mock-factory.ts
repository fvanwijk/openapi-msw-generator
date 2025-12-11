import { toPascalCase } from "./string-utils.js";

function extractSchemaNameFromRef(ref: string): string | null {
  const match = ref.match(/#\/components\/schemas\/(.+)$/);
  return match ? match[1] : null;
}

function getDefaultValue(propSchema: any): string {
  // Handle inline enum - use first non-null value
  if (propSchema.enum && Array.isArray(propSchema.enum)) {
    const firstValue = propSchema.enum.find((val: any) => val !== null);
    return typeof firstValue === "string"
      ? `"${firstValue}"`
      : String(firstValue);
  }

  // Handle $ref (object reference) - call the factory function
  if (propSchema.$ref) {
    const refSchemaName = extractSchemaNameFromRef(propSchema.$ref);
    if (refSchemaName) {
      const typeName = toPascalCase(refSchemaName);
      return `default${typeName}()`;
    }
  }

  // Handle array with $ref items - call factory function
  if (propSchema.type === "array" && propSchema.items?.$ref) {
    const refSchemaName = extractSchemaNameFromRef(propSchema.items.$ref);
    if (refSchemaName) {
      const typeName = toPascalCase(refSchemaName);
      return `[default${typeName}()]`;
    }
    return "[]";
  }

  // Handle primitive types
  switch (propSchema.type) {
    case "string":
      return '""';
    case "number":
    case "integer":
      return "0";
    case "boolean":
      return "false";
    case "array":
      return "[]";
    case "object":
      return "{}";
    default:
      return "null";
  }
}

export function generateMockFactory(schemaName: string): string {
  const typeName = toPascalCase(schemaName);

  return `export const create${typeName} = (overrides: Partial<${typeName}> = {}): ${typeName} => ({
  ...default${typeName}(),
  ...overrides,
});`;
}

export function generateDefaultsFactory(
  schemaName: string,
  schema: any
): string {
  const typeName = toPascalCase(schemaName);

  // Handle enum types - return the first non-null enum value
  if (schema.enum && Array.isArray(schema.enum)) {
    const firstValue = schema.enum.find((val: any) => val !== null);
    const enumValue =
      typeof firstValue === "string" ? `"${firstValue}"` : String(firstValue);
    return `export const default${typeName} = (): ${typeName} => ${enumValue};`;
  }

  const properties = schema.properties || {};

  const propertyLines = Object.entries(properties)
    .map(([propName, propSchema]: [string, any]) => {
      const defaultValue = getDefaultValue(propSchema);
      return `  ${propName}: ${defaultValue},`;
    })
    .join("\n");

  return `export const default${typeName} = (): ${typeName} => ({
${propertyLines}
});`;
}

export function generateDefaultsFile(
  schemas: Record<string, any>,
  tsTypesPath: string
): string {
  const typeNames = Object.keys(schemas).map((schemaName) =>
    toPascalCase(schemaName)
  );
  const importStatement = `import type { ${typeNames.join(
    ", "
  )} } from "${tsTypesPath}";`;

  // No need for topological sort with functions - they can reference each other
  const defaultExports = Object.entries(schemas)
    .map(([schemaName, schema]) => generateDefaultsFactory(schemaName, schema))
    .join("\n\n");

  return `${importStatement}\n\n${defaultExports}\n`;
}
