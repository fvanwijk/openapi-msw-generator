import { toCamelCase, toPascalCase } from "./string-utils.js";
import type { OpenAPISchema } from "./types.js";

function extractSchemaNameFromRef(ref: string): string | null {
  const match = ref.match(/#\/components\/schemas\/(.+)$/);
  return match ? match[1] : null;
}

function getDefaultValue(
  propSchema: OpenAPISchema,
  propName?: string,
  allSchemas?: Record<string, OpenAPISchema>
): string {
  // Handle inline enum - use first non-null value
  if (propSchema.enum && Array.isArray(propSchema.enum)) {
    const firstValue = propSchema.enum.find((val: unknown) => val !== null);
    return typeof firstValue === "string"
      ? `"${firstValue}"`
      : String(firstValue);
  }

  // Handle $ref (object reference) - call the factory function
  if (propSchema.$ref) {
    const refSchemaName = extractSchemaNameFromRef(propSchema.$ref);
    if (refSchemaName && allSchemas && allSchemas[refSchemaName]) {
      const refSchema = allSchemas[refSchemaName];
      // If it's an enum schema, return the first enum value directly
      if (refSchema.enum && Array.isArray(refSchema.enum)) {
        const firstValue = refSchema.enum.find((val: unknown) => val !== null);
        return typeof firstValue === "string"
          ? `"${firstValue}"`
          : String(firstValue);
      }
      // Otherwise, call the default factory function
      const typeName = toPascalCase(refSchemaName);
      return `default${typeName}(i)`;
    }
  }

  // Handle array with $ref items - check if it's an enum or object schema
  if (propSchema.type === "array" && propSchema.items?.$ref) {
    const refSchemaName = extractSchemaNameFromRef(propSchema.items.$ref);
    if (refSchemaName && allSchemas && allSchemas[refSchemaName]) {
      const refSchema = allSchemas[refSchemaName];
      // If it's an enum schema, return array with first enum value
      if (refSchema.enum && Array.isArray(refSchema.enum)) {
        const firstValue = refSchema.enum.find((val: unknown) => val !== null);
        const enumValue =
          typeof firstValue === "string"
            ? `"${firstValue}"`
            : String(firstValue);
        return `[${enumValue}]`;
      }
      // Otherwise, call the default factory function
      const typeName = toPascalCase(refSchemaName);
      return `[default${typeName}(i)]`;
    }
    return "[]";
  }

  // Handle array with enum items - use first enum value
  if (
    propSchema.type === "array" &&
    propSchema.items?.enum &&
    Array.isArray(propSchema.items.enum)
  ) {
    const firstValue = propSchema.items.enum.find(
      (val: unknown) => val !== null
    );
    const enumValue =
      typeof firstValue === "string" ? `"${firstValue}"` : String(firstValue);
    return `[${enumValue}]`;
  }

  // Handle primitive types
  switch (propSchema.type) {
    case "string":
      return propName ? `"${propName}"` : '""';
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

  return `export const create${typeName} = (overrides: Partial<${typeName}> = {}, i?: number): ${typeName} => ({
  ...default${typeName}(i),
  ...overrides,
});`;
}

export function generateDefaultsFactory(
  schemaName: string,
  schema: OpenAPISchema,
  allSchemas?: Record<string, OpenAPISchema>
): string {
  const typeName = toPascalCase(schemaName);

  // Handle enum types - return the first non-null enum value
  if (schema.enum && Array.isArray(schema.enum)) {
    const firstValue = schema.enum.find((val: unknown) => val !== null);
    const enumValue =
      typeof firstValue === "string" ? `"${firstValue}"` : String(firstValue);
    return `// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const default${typeName} = (i?: number): ${typeName} => ${enumValue};`;
  }

  const properties = schema.properties || {};

  const propertyLines = Object.entries(properties)
    .map(([propName, propSchema]: [string, OpenAPISchema]) => {
      const defaultValue = getDefaultValue(propSchema, propName, allSchemas);
      return `  ${propName}: ${defaultValue},`;
    })
    .join("\n");

  return `// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const default${typeName} = (i?: number): ${typeName} => ({
${propertyLines}
});`;
}

export function generateDefaultsFile(
  schemas: Record<string, OpenAPISchema>,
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
    .map(([schemaName, schema]) =>
      generateDefaultsFactory(schemaName, schema, schemas)
    )
    .join("\n\n");

  return `${importStatement}\n\n${defaultExports}\n`;
}

export function generateDefaultFile(
  schemaName: string,
  schema: OpenAPISchema,
  allSchemas: Record<string, OpenAPISchema>,
  tsTypesPath: string,
  pathParams: Set<string> = new Set()
): string {
  const typeName = toPascalCase(schemaName);

  // Only need to import the main type for this schema
  const referencedDefaults = new Set<string>();

  // Recursively find all $ref dependencies for default function imports
  function findRefs(schema: OpenAPISchema) {
    if (!schema) return;

    if (schema.$ref) {
      const refName = extractSchemaNameFromRef(schema.$ref);
      if (refName && allSchemas[refName]) {
        // Only add if it's an object schema, not an enum
        if (!allSchemas[refName].enum) {
          const refTypeName = toPascalCase(refName);
          referencedDefaults.add(`default${refTypeName}`);
        }
      }
    }

    if (schema.properties) {
      Object.values(schema.properties).forEach((prop: OpenAPISchema) =>
        findRefs(prop)
      );
    }

    if (schema.items) {
      findRefs(schema.items);
    }
  }

  findRefs(schema);

  // Adjust the types path for the config directory (one level deeper than mocks/)
  const adjustedTypesPath = tsTypesPath.startsWith("../")
    ? "../" + tsTypesPath
    : "../../" + tsTypesPath;

  const importLines = [];
  importLines.push(`import type { Condition } from "@msw/data";`);
  importLines.push(`import type { ${typeName} } from "${adjustedTypesPath}";`);

  // Import default functions from other config files
  for (const defaultName of referencedDefaults) {
    if (defaultName !== `default${typeName}`) {
      const refTypeName = defaultName.replace(/^default/, "");
      const refIdentifierName = toCamelCase(refTypeName);
      importLines.push(
        `import { ${defaultName} } from "./${refIdentifierName}";`
      );
    }
  }

  const defaultFactory = generateDefaultsFactory(
    schemaName,
    schema,
    allSchemas
  );

  // Generate mapToQueryCondition function for type conversion
  const mapFunction = generateMapToQueryCondition(typeName, schema, pathParams);

  return `${importLines.join("\n")}\n\n${defaultFactory}\n\n${mapFunction}\n`;
}

function generateMapToQueryCondition(
  typeName: string,
  schema: OpenAPISchema,
  pathParams: Set<string>
): string {
  const properties = schema.properties || {};

  // Build the mapping logic only for path parameters
  const mappings: string[] = [];

  for (const paramName of pathParams) {
    const propSchema = properties[paramName];
    if (!propSchema) continue;

    const propType = propSchema.type;

    if (propType === "number" || propType === "integer") {
      mappings.push(
        `    ${paramName}: params.${paramName} !== undefined ? Number(params.${paramName}) : undefined,`
      );
    } else {
      // For strings and other types, pass through as-is
      mappings.push(`    ${paramName}: params.${paramName},`);
    }
  }

  // If no path params, return params as-is
  if (mappings.length === 0) {
    return `export function mapToQueryCondition(params: Record<string, string>): Condition<${typeName}> {
  return params as Condition<${typeName}>;
}`;
  }

  return `export function mapToQueryCondition(params: Record<string, string>): Condition<${typeName}> {
  return {
${mappings.join("\n")}
  };
}`;
}
