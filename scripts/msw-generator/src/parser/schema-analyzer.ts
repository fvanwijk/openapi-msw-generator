import type { ParsedHandler, ParsedSchema, SchemaObject } from './types.js';
import { normalizeSchemaName } from '../utils/string-utils.js';

export interface SchemaDependency {
  name: string;
  dependencies: Set<string>;
  usageCount: number;
  category: 'response' | 'request' | 'shared';
  needsConfig: boolean;
}

export interface SchemaAnalysis {
  dependencies: Map<string, SchemaDependency>;
  sharedSchemas: Set<string>;
  usedSchemas: Set<string>;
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
      category: 'shared',
      dependencies: new Set(),
      name,
      needsConfig: false,
      usageCount: 0,
    });
  }

  // Collect all schema references from handlers
  const responseSchemas = new Set<string>();
  const requestSchemas = new Set<string>();
  const postOnlySchemas = new Set<string>();

  for (const handler of handlers) {
    if (handler.responseSchema) {
      responseSchemas.add(handler.responseSchema);
      usedSchemas.add(handler.responseSchema);
    }
    if (handler.requestSchema) {
      requestSchemas.add(handler.requestSchema);
      usedSchemas.add(handler.requestSchema);

      // Track POST-only request schemas
      if (handler.method === 'post') {
        postOnlySchemas.add(handler.requestSchema);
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
      const dep = dependencies.get(depName);
      if (dep) {
        dep.usageCount++;
      }
    }
  }

  // Categorize schemas
  for (const [name, dep] of dependencies) {
    if (responseSchemas.has(name)) {
      dep.category = 'response';
      dep.needsConfig = true;
    } else if (postOnlySchemas.has(name)) {
      dep.category = 'request';
      dep.needsConfig = true; // POST schemas need config for collection
    } else if (requestSchemas.has(name)) {
      dep.category = 'request';
      dep.needsConfig = false; // Non-POST request schemas don't need config
    }
  }

  // Determine shared schemas (used 2+ times)
  const sharedSchemas = new Set<string>();
  for (const [name, dep] of dependencies) {
    if (dep.usageCount >= 2 && usedSchemas.has(name)) {
      sharedSchemas.add(name);
      dep.needsConfig = true;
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
    sharedSchemas,
    usedSchemas,
  };
}

/**
 * Recursively collects all schema dependencies (via $ref).
 */
function collectDependencies(
  schema: SchemaObject,
  allSchemas: Map<string, ParsedSchema>,
  visited = new Set<string>(),
): Set<string> {
  const deps = new Set<string>();

  function traverse(obj: any) {
    if (!obj || typeof obj !== 'object') return;

    // Handle $ref
    if ('$ref' in obj) {
      const refName = extractRefName(obj.$ref);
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
