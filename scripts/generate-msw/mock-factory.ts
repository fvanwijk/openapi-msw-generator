import { toCamelCase, toPascalCase } from './string-utils.js';
import type { OpenAPISchema } from './types.js';

function extractSchemaNameFromRef(ref: string): string | null {
  const match = ref.match(/#\/components\/schemas\/(.+)$/);
  return match ? match[1] : null;
}

function getDefaultValue(
  propSchema: OpenAPISchema,
  propName?: string,
  allSchemas?: Record<string, OpenAPISchema>,
): string {
  // Handle inline enum - use first non-null value
  if (propSchema.enum && Array.isArray(propSchema.enum)) {
    const firstValue = propSchema.enum.find((val: unknown) => val !== null);
    return typeof firstValue === 'string' ? `"${firstValue}"` : String(firstValue);
  }

  // Handle $ref (object reference) - call the factory function
  if (propSchema.$ref) {
    const refSchemaName = extractSchemaNameFromRef(propSchema.$ref);
    if (refSchemaName && allSchemas && allSchemas[refSchemaName]) {
      const refSchema = allSchemas[refSchemaName];
      // If it's an enum schema, return the first enum value directly
      if (refSchema.enum && Array.isArray(refSchema.enum)) {
        const firstValue = refSchema.enum.find((val: unknown) => val !== null);
        return typeof firstValue === 'string' ? `"${firstValue}"` : String(firstValue);
      }
      // Otherwise, call the create factory function
      const typeName = toPascalCase(refSchemaName);
      return `create${typeName}({}, i)`;
    }
  }

  // Handle array with $ref items - check if it's an enum or object schema
  if (propSchema.type === 'array' && propSchema.items?.$ref) {
    const refSchemaName = extractSchemaNameFromRef(propSchema.items.$ref);
    if (refSchemaName && allSchemas && allSchemas[refSchemaName]) {
      const refSchema = allSchemas[refSchemaName];
      // If it's an enum schema, return array with first enum value
      if (refSchema.enum && Array.isArray(refSchema.enum)) {
        const firstValue = refSchema.enum.find((val: unknown) => val !== null);
        const enumValue = typeof firstValue === 'string' ? `"${firstValue}"` : String(firstValue);
        return `[${enumValue}]`;
      }
      // Otherwise, call the create factory function
      const typeName = toPascalCase(refSchemaName);
      return `[create${typeName}({}, i)]`;
    }
    return '[]';
  }

  // Handle array with enum items - use first enum value
  if (
    propSchema.type === 'array' &&
    propSchema.items?.enum &&
    Array.isArray(propSchema.items.enum)
  ) {
    const firstValue = propSchema.items.enum.find((val: unknown) => val !== null);
    const enumValue = typeof firstValue === 'string' ? `"${firstValue}"` : String(firstValue);
    return `[${enumValue}]`;
  }

  // Handle primitive types
  switch (propSchema.type) {
    case 'string':
      // Handle binary format (Blob)
      if (propSchema.format === 'binary') {
        return 'new Blob()';
      }
      return propName ? `"${propName}"` : '""';
    case 'number':
    case 'integer':
      return '0';
    case 'boolean':
      return 'false';
    case 'array':
      return '[]';
    case 'object':
      return '{}';
    default:
      return 'null';
  }
}

export function generateMockFactory(
  schemaName: string,
  schema: OpenAPISchema,
  allSchemas?: Record<string, OpenAPISchema>,
): string {
  const typeName = toPascalCase(schemaName);

  // Handle enum types - return the first non-null enum value directly
  if (schema.enum && Array.isArray(schema.enum)) {
    const firstValue = schema.enum.find((val: unknown) => val !== null);
    const enumValue = typeof firstValue === 'string' ? `"${firstValue}"` : String(firstValue);
    return `export const create${typeName} = (
  overrides: Partial<${typeName}> = {},
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): ${typeName} => overrides as ${typeName} ?? ${enumValue};`;
  }

  // Handle primitive type schemas (like Stream which is string with binary format)
  if (!schema.properties || Object.keys(schema.properties).length === 0) {
    // For primitive types, provide a simple default
    let defaultValue = 'null';
    if (schema.type === 'string') {
      defaultValue = schema.format === 'binary' ? 'new Blob()' : '""';
    } else if (schema.type === 'number' || schema.type === 'integer') {
      defaultValue = '0';
    } else if (schema.type === 'boolean') {
      defaultValue = 'false';
    } else if (schema.type === 'array') {
      defaultValue = '[]';
    }

    return `export const create${typeName} = (
  overrides?: ${typeName},
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): ${typeName} => overrides ?? ${defaultValue};`;
  }

  const properties = schema.properties || {};

  const propertyLines = Object.entries(properties)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([propName, propSchema]: [string, OpenAPISchema]) => {
      const defaultValue = getDefaultValue(propSchema, propName, allSchemas);
      return `  ${propName}: ${defaultValue},`;
    })
    .join('\n');

  return `export const create${typeName} = (
  overrides: Partial<${typeName}> = {},
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): ${typeName} => ({
${propertyLines}
  ...overrides,
});`;
}

export function generateDefaultsFactory(
  schemaName: string,
  schema: OpenAPISchema,
  allSchemas?: Record<string, OpenAPISchema>,
): string {
  const typeName = toPascalCase(schemaName);

  // Handle enum types - return the first non-null enum value
  if (schema.enum && Array.isArray(schema.enum)) {
    const firstValue = schema.enum.find((val: unknown) => val !== null);
    const enumValue = typeof firstValue === 'string' ? `"${firstValue}"` : String(firstValue);
    return `export const default${typeName} = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): ${typeName} => ${enumValue};`;
  }

  const properties = schema.properties || {};

  const propertyLines = Object.entries(properties)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([propName, propSchema]: [string, OpenAPISchema]) => {
      const defaultValue = getDefaultValue(propSchema, propName, allSchemas);
      return `  ${propName}: ${defaultValue},`;
    })
    .join('\n');

  return `export const default${typeName} = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): ${typeName} => ({
${propertyLines}
});`;
}

export function generateDefaultFile(
  schemaName: string,
  schema: OpenAPISchema,
  allSchemas: Record<string, OpenAPISchema>,
  tsTypesPath: string,
  pathParams: Set<string> = new Set(),
  needsMapToQuery: boolean = false,
  responseSchemas: Set<string> = new Set(),
  sharedSchemas: Set<string> = new Set(),
): string {
  const typeName = toPascalCase(schemaName);

  // Collect referenced schemas and categorize them
  const referencedResponseSchemas = new Set<string>(); // Schemas with their own config files
  const referencedSharedSchemas = new Set<string>(); // Schemas in shared.ts
  const referencedInlineSchemas = new Set<string>(); // Schemas to generate inline (used only once)
  const referencedTypeImports = new Set<string>(); // Type imports needed for inline schemas

  // Recursively find all $ref dependencies
  function findRefs(schema: OpenAPISchema) {
    if (!schema) return;

    if (schema.$ref) {
      const refName = extractSchemaNameFromRef(schema.$ref);
      if (refName && allSchemas[refName]) {
        const refSchema = allSchemas[refName];
        // Skip enum schemas and primitive schemas (non-objects) - they're handled inline
        if (!refSchema.enum && refSchema.properties) {
          // Check if this is a response schema (has its own config file)
          if (responseSchemas.has(refName)) {
            referencedResponseSchemas.add(refName);
          } else if (sharedSchemas.has(refName)) {
            // It's in shared.ts
            referencedSharedSchemas.add(refName);
          } else {
            // It's a dependency schema used only once - generate inline
            referencedInlineSchemas.add(refName);
            referencedTypeImports.add(refName);
          }
        }
      }
    }

    if (schema.properties) {
      Object.values(schema.properties).forEach((prop: OpenAPISchema) => findRefs(prop));
    }

    if (schema.items) {
      findRefs(schema.items);
    }
  }

  findRefs(schema);

  const importLines = [];
  importLines.push(`import type { Condition } from "@msw/data";`);

  // Import main type and dependency types (including shared types)
  // Convert all schema names to PascalCase for type imports
  const allTypeImports = new Set([
    typeName,
    ...Array.from(referencedTypeImports).map(toPascalCase),
    ...Array.from(referencedSharedSchemas).map(toPascalCase),
  ]);
  const typeImports = Array.from(allTypeImports).join(', ');
  importLines.push(`import type { ${typeImports} } from "${tsTypesPath}";`);

  // Import create functions from other config files (only for response schemas)
  for (const refName of referencedResponseSchemas) {
    if (refName !== schemaName) {
      const refTypeName = toPascalCase(refName);
      const refIdentifierName = toCamelCase(refName);
      const createFn = `create${refTypeName}`;
      importLines.push(`import { ${createFn} } from "./${refIdentifierName}";`);
    }
  }

  // Import create functions from shared.ts
  if (referencedSharedSchemas.size > 0) {
    const sharedImports = Array.from(referencedSharedSchemas)
      .map((name) => `create${toPascalCase(name)}`)
      .join(', ');
    importLines.push(`import { ${sharedImports} } from "./shared";`);
  }

  // Generate inline factories for dependency schemas used only once (in dependency order)
  const inlineFactories: string[] = [];
  const processedDeps = new Set<string>();

  function generateInlineDependencies(depSchemaName: string) {
    if (processedDeps.has(depSchemaName)) return;
    processedDeps.add(depSchemaName);

    const depSchema = allSchemas[depSchemaName];
    if (!depSchema || depSchema.enum || !depSchema.properties) return;

    // First, recursively process this schema's dependencies (only inline ones)
    function findDepsRefs(s: OpenAPISchema) {
      if (!s) return;
      if (s.$ref) {
        const refName = extractSchemaNameFromRef(s.$ref);
        if (refName && referencedInlineSchemas.has(refName) && !processedDeps.has(refName)) {
          generateInlineDependencies(refName);
        }
      }
      if (s.properties) {
        Object.values(s.properties).forEach((prop: OpenAPISchema) => findDepsRefs(prop));
      }
      if (s.items) {
        findDepsRefs(s.items);
      }
    }
    findDepsRefs(depSchema);

    // Then generate this schema's factory
    inlineFactories.push(generateMockFactory(depSchemaName, depSchema, allSchemas));
  }

  for (const depName of referencedInlineSchemas) {
    generateInlineDependencies(depName);
  }

  const createFactory = generateMockFactory(schemaName, schema, allSchemas);

  // Generate mapToQueryCondition function for type conversion only if needed
  const parts = [importLines.join('\n')];

  // Add inline dependency factories first
  if (inlineFactories.length > 0) {
    parts.push(inlineFactories.join('\n\n'));
  }

  // Then add main factory
  parts.push(createFactory);

  if (needsMapToQuery) {
    const mapFunction = generateMapToQueryCondition(typeName, schema, pathParams);
    parts.push(mapFunction);
  }

  // Always add mapToCollectionItem for response schemas (used in POST/PUT/PATCH)
  const mapToCollectionItemFunc = generateMapToCollectionItem(schemaName);
  parts.push(mapToCollectionItemFunc);

  return parts.join('\n\n') + '\n';
}

function generateMapToQueryCondition(
  typeName: string,
  schema: OpenAPISchema,
  pathParams: Set<string>,
): string {
  const properties = schema.properties || {};

  // Build the mapping logic only for path parameters
  const mappings: string[] = [];

  for (const paramName of pathParams) {
    const propSchema = properties[paramName];
    if (!propSchema) continue;

    const propType = propSchema.type;

    if (propType === 'number' || propType === 'integer') {
      mappings.push(
        `    ${paramName}: params.${paramName} !== undefined ? Number(params.${paramName}) : undefined,`,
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
${mappings.join('\n')}
  };
}`;
}

function generateMapToCollectionItem(schemaName: string): string {
  const typeName = toPascalCase(schemaName);

  return `export function mapToCollectionItem<
  TBody = Partial<${typeName}>,
  TParams extends Record<string, string> = Record<string, string>,
>(
  body: TBody,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  params?: TParams,
): ${typeName} {
  return create${typeName}(body as Partial<${typeName}>);
}`;
}

export function generateSharedFile(
  allSchemas: Record<string, OpenAPISchema>,
  sharedSchemas: Set<string>,
  tsTypesPath: string,
): string {
  // Collect all type imports needed
  const typeImports = new Set<string>();

  // Determine dependency order for shared schemas
  const schemaOrder: string[] = [];
  const processed = new Set<string>();

  function addWithDependencies(schemaName: string) {
    if (processed.has(schemaName) || !sharedSchemas.has(schemaName)) return;

    const schema = allSchemas[schemaName];
    if (!schema || !schema.properties) return;

    // Add dependencies first
    function findDeps(s: OpenAPISchema) {
      if (!s) return;
      if (s.$ref) {
        const refName = extractSchemaNameFromRef(s.$ref);
        if (refName && sharedSchemas.has(refName) && !processed.has(refName)) {
          addWithDependencies(refName);
        }
      }
      if (s.properties) {
        Object.values(s.properties).forEach((prop: OpenAPISchema) => findDeps(prop));
      }
      if (s.items) {
        findDeps(s.items);
      }
    }
    findDeps(schema);

    // Add this schema
    processed.add(schemaName);
    schemaOrder.push(schemaName);
    typeImports.add(schemaName);
  }

  // Process all shared schemas
  for (const schemaName of sharedSchemas) {
    addWithDependencies(schemaName);
  }

  // Generate imports
  const importLines = [];
  if (typeImports.size > 0) {
    const types = Array.from(typeImports)
      .map((name) => toPascalCase(name))
      .join(', ');
    importLines.push(`import type { ${types} } from "${tsTypesPath}";`);
  }

  // Generate factory functions in dependency order
  const factories = schemaOrder.map((schemaName) =>
    generateMockFactory(schemaName, allSchemas[schemaName], allSchemas),
  );

  const parts = [importLines.join('\n'), ...factories];
  return parts.join('\n\n') + '\n';
}
