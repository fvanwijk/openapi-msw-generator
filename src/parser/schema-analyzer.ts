import type { ParsedHandler, ParsedSchema, SchemaObject } from './types.js';
import { normalizeSchemaName, toPascalCase } from '../utils/string-utils.js';

export interface SchemaDependency {
  name: string;
  dependencies: Set<string>;
}

export interface SchemaAnalysis {
  dependencies: Map<string, SchemaDependency>;
  usedSchemas: Set<string>;
}

function inferSchemaFromPath(path: string, schemas: Map<string, ParsedSchema>): string | undefined {
  const resourceSegments = path
    .split('/')
    .filter(Boolean)
    .filter((segment) => !/^\{[^/]+\}$/.test(segment));
  const lastResourceSegment = resourceSegments.at(-1);

  if (!lastResourceSegment) {
    return undefined;
  }

  const candidates = [lastResourceSegment.replace(/s$/, ''), lastResourceSegment]
    .filter(Boolean)
    .map((segment) => segment.toLowerCase())
    .flatMap((segment) => [segment, toPascalCase(segment).toLowerCase()]);

  for (const candidate of new Set(candidates)) {
    for (const [schemaKey, schema] of schemas) {
      if (schemaKey.toLowerCase() === candidate || schema.name.toLowerCase() === candidate) {
        return schemaKey;
      }
    }
  }

  return undefined;
}

/**
 * Analyzes schemas to determine dependencies, usage, and which need config files.
 */
export function analyzeSchemas(
  schemas: Map<string, ParsedSchema>,
  handlers: ParsedHandler[],
): SchemaAnalysis {
  const dependencies = new Map<string, SchemaDependency>();
  const usedSchemas = new Set<string>();

  // Initialize all schemas
  for (const [name] of schemas) {
    dependencies.set(name, {
      dependencies: new Set(),
      name,
    });
  }

  for (const handler of handlers) {
    if (handler.responseSchema) {
      usedSchemas.add(handler.responseSchema);
    }
    if (handler.requestSchema) {
      usedSchemas.add(handler.requestSchema);
    }
    if (!handler.responseSchema && !handler.requestSchema) {
      const inferredSchema = inferSchemaFromPath(handler.path, schemas);
      if (inferredSchema) {
        usedSchemas.add(inferredSchema);
      }
    }
  }

  // Analyze dependencies for each schema
  for (const [name, parsed] of schemas) {
    if (!usedSchemas.has(name)) continue;

    const deps = collectDependencies(parsed.schema, schemas);
    const schemaDep = dependencies.get(name)!;
    schemaDep.dependencies = deps;

    // Track usage count for dependencies
    for (const depName of deps) {
      usedSchemas.add(depName);
    }
  }

  // Filter to only used schemas
  const filteredDeps = new Map<string, SchemaDependency>();
  for (const [name, dep] of dependencies) {
    if (usedSchemas.has(name)) {
      filteredDeps.set(name, dep);
    }
  }

  return {
    dependencies: filteredDeps,
    usedSchemas,
  };
}

/**
 * Recursively collects all schema dependencies (via $ref).
 */
export function collectDependencies(
  schema: SchemaObject,
  allSchemas: Map<string, ParsedSchema>,
  visited = new Set<string>(),
): Set<string> {
  const deps = new Set<string>();

  function traverse(obj: unknown) {
    if (!obj || typeof obj !== 'object') return;

    // Handle $ref
    if ('$ref' in obj) {
      const refName = extractRefName(obj.$ref as string);
      if (refName && !visited.has(refName)) {
        visited.add(refName);

        const refSchema = allSchemas.get(refName);
        // Only add dependency if there is really a dependency (call imported factory function)
        if (refSchema?.schema.type === 'object') {
          deps.add(refName);
          // Recursively traverse referenced schema
          const subDeps = collectDependencies(refSchema.schema, allSchemas, visited);
          subDeps.forEach((d) => deps.add(d));
        }
      }
      return;
    }

    // Traverse all object properties
    if (Array.isArray(obj)) {
      obj.forEach(traverse);
    } else {
      Object.values(obj).forEach(traverse);
    }
  }

  traverse(schema);
  return deps;
}

export function extractRefName(ref: string): string | undefined {
  const parts = ref.split('/');
  const name = parts[parts.length - 1];
  return normalizeSchemaName(name);
}
