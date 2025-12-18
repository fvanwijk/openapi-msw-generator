import path from 'node:path';

import type {
  ConfigFileModel,
  GenerationModel,
  HandlerFileModel,
  HandlerModel,
  Import,
  MainFileModel,
  PathGroupModel,
  PropertyModel,
  SchemaFileModel,
  SchemaModel,
} from './types.js';
import type { ResolvedConfig } from '../config/types.js';
import type { PathGroup } from '../parser/path-grouper.js';
import type { SchemaAnalysis } from '../parser/schema-analyzer.js';
import type { ParsedSchema, SchemaObject } from '../parser/types.js';
import {
  convertPathParams,
  getConfigFileName,
  getFactoryFunctionName,
  getHandlerName,
  getSchemaVariableName,
  normalizeSchemaName,
  toPascalCase,
} from '../utils/string-utils.js';

/**
 * Recursively resolve the non-null type from a property schema.
 * Handles cases like:
 * - { oneOf: [{ type: "null" }, { type: "boolean" }] }
 * - { oneOf: [{ type: "null" }, { $ref: "..." }] }
 */
export function resolveNonNullType(
  prop: SchemaObject,
  schemas: Map<string, ParsedSchema>,
): { type: string; format?: string; ref?: string } {
  // Treat type: ["null", ...] as oneOf: [ {type: "null"}, ... ]
  if (Array.isArray(prop.type)) {
    // Convert to oneOf and recurse
    const oneOf = prop.type.map((t) => ({ type: t }));
    return resolveNonNullType({ ...prop, oneOf, type: undefined }, schemas);
  }

  // Handle oneOf unions
  if (prop.oneOf && Array.isArray(prop.oneOf)) {
    for (const item of prop.oneOf) {
      const schema = item as SchemaObject;

      // Skip null types
      if (schema.type === 'null') continue;

      // If it has a $ref, resolve it
      if (schema.$ref) {
        const refName = normalizeSchemaName(schema.$ref.split('/').pop() || '');
        // Look up the referenced schema to check if it's an enum
        const refSchema = schemas.get(refName)?.schema;

        if (refSchema && Array.isArray(refSchema.enum)) {
          return { ref: refName, type: 'enum' };
        }
        return { ref: refName, type: 'object' };
      }

      // If it has a primitive type, use it
      if (schema.type && schema.type !== 'null' && !Array.isArray(schema.type)) {
        return {
          format: schema.format,
          type: schema.type,
        };
      }

      // Recursively resolve nested oneOf or type array
      if (schema.oneOf || Array.isArray(schema.type)) {
        return resolveNonNullType(schema, schemas);
      }
    }

    // No non-null types in oneOf
    return { type: 'null' };
  }

  // Default fallback
  return { format: prop.format, type: prop.type || 'string' };
}

export function buildGenerationModel(
  config: ResolvedConfig,
  pathGroups: PathGroup[],
  schemas: Map<string, ParsedSchema>,
  analysis: SchemaAnalysis,
): GenerationModel {
  // Build schema models
  const schemaModels = buildSchemaModels(schemas, analysis);

  // Build path group models with handlers
  const pathGroupModels = buildPathGroupModels(pathGroups, schemaModels, config);

  // Build file models
  const handlerFiles = buildHandlerFiles(pathGroupModels, schemaModels, config);
  const configFiles = buildConfigFiles(schemaModels, analysis, config, pathGroupModels);
  const schemaFile = buildSchemaFile(pathGroupModels, config);
  const mainFile = buildMainFile(handlerFiles, config);

  return {
    config,
    files: {
      configs: configFiles,
      handlers: handlerFiles,
      main: mainFile,
      schemas: schemaFile,
    },
    pathGroups: pathGroupModels,
    schemas: schemaModels,
  };
}

export function buildSchemaModels(
  schemas: Map<string, ParsedSchema>,
  analysis: SchemaAnalysis,
): Map<string, SchemaModel> {
  const models = new Map<string, SchemaModel>();

  for (const [name, parsed] of schemas) {
    if (!analysis.usedSchemas.has(name)) continue;
    const dep = analysis.dependencies.get(name)!;
    const schema = parsed.schema;

    const schemaType = Array.isArray(schema.type)
      ? schema.type.find((t) => t !== 'null')
      : schema.type;

    // Determine schema type
    let type: SchemaModel['type'] = 'object';
    if (schemaType === 'array') {
      type = 'array';
    } else if (schemaType === 'string' && schema.format === 'binary') {
      type = 'binary';
    } else if (schema.enum) {
      type = 'enum';
    } else if (schemaType && schemaType !== 'object') {
      type = 'primitive';
    }

    // Build properties
    const properties: Record<string, PropertyModel> = {};
    if (schema.properties) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        const prop = propSchema as SchemaObject;
        // Pick the first non-null type
        const propType = Array.isArray(prop.type) ? prop.type.find((t) => t !== 'null') : prop.type;

        // Resolve the actual type by recursively traversing oneOf/type arrays
        const resolvedType = resolveNonNullType(prop, schemas);

        const property: PropertyModel = {
          format: resolvedType.format || prop.format,
          name: propName,
          required: schema.required?.includes(propName) || false,
          type: resolvedType.type || propType || 'string',
        };

        // If we found a ref during resolution, use it
        if (resolvedType.ref) {
          property.ref = resolvedType.ref;
          // Only override type if not already enum
          if (resolvedType.type === 'enum') {
            property.type = 'enum';
            const refSchema = schemas.get(resolvedType.ref);
            if (refSchema?.schema.enum) {
              property.enum = refSchema.schema.enum;
            }
          } else {
            property.type = resolvedType.type;
            // Check if the referenced schema is an enum
            const refSchema = schemas.get(resolvedType.ref);
            if (refSchema?.schema.enum) {
              property.enum = refSchema.schema.enum;
              property.type = 'enum';
            }
          }
        }

        // Handle oneOf unions (e.g., { oneOf: [{ type: "null" }, { $ref: "..." }] })
        if (!resolvedType.ref && prop.oneOf && Array.isArray(prop.oneOf)) {
          // Find first non-null schema in the union
          const nonNullSchema = prop.oneOf.find((item: any) => {
            return item.type !== 'null' && item.$ref;
          });

          if (nonNullSchema && nonNullSchema.$ref) {
            const refName = normalizeSchemaName(nonNullSchema.$ref.split('/').pop() || '');
            property.ref = refName;
            // Check if the referenced schema is an enum
            const refSchema = schemas.get(refName);
            if (refSchema?.schema.enum) {
              property.enum = refSchema.schema.enum;
              property.type = 'enum';
            } else if (property.type !== 'enum') {
              property.type = 'object';
            }
          }
        }

        // Handle $ref (direct schema reference)
        if (prop.$ref) {
          const refName = normalizeSchemaName(prop.$ref.split('/').pop() || '');
          property.ref = refName;
          // Check if the referenced schema is an enum
          const refSchema = schemas.get(refName);
          if (refSchema?.schema.enum) {
            property.enum = refSchema.schema.enum;
            property.type = 'enum';
          } else if (property.type !== 'enum') {
            property.type = 'object';
          }
        }

        // Handle arrays
        if (prop.type === 'array' && prop.items) {
          property.isArray = true;
          const items = prop.items as SchemaObject;

          // Array of $ref
          if (items.$ref) {
            const refName = normalizeSchemaName(items.$ref.split('/').pop() || '');
            property.items = refName;
            property.type = 'array';

            // Check if the referenced schema is an enum
            const refSchema = schemas.get(refName);
            if (refSchema?.schema.enum) {
              property.itemsIsEnum = true;
              property.enum = refSchema.schema.enum;
            }
          }
        }

        // Handle inline enums
        if (prop.enum) {
          property.enum = prop.enum;
          property.type = 'enum';
        }

        properties[propName] = property;
        // Final check: if property has a ref to an enum schema, set type to 'enum' unless already 'enum'
        if (property.ref && property.type !== 'enum') {
          const refSchema = schemas.get(property.ref);
          if (refSchema?.schema.enum) {
            property.enum = refSchema.schema.enum;
            property.type = 'enum';
          }
        }
      }
    }

    models.set(name, {
      category: dep.category,
      dependencies: Array.from(dep.dependencies),
      enumValues: schema.enum,
      name,
      needsConfig: dep.needsConfig,
      properties: Object.keys(properties).length > 0 ? properties : undefined,
      tsType: toPascalCase(name),
      type,
      usageCount: dep.usageCount,
    });
  }

  return models;
}

export function buildPathGroupModels(
  pathGroups: PathGroup[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): PathGroupModel[] {
  return pathGroups.map((group) => {
    const handlers: HandlerModel[] = group.handlers.map((handler) => {
      const convertedPath = convertPathParams(handler.path);
      // Prepend baseUrl (defaults to '*')
      const mswPath = config.baseUrl + convertedPath;

      // Use plural name for collection GET (array responses), singular for item routes
      const hasParams = handler.pathParams.length > 0;
      const isCollectionGet = handler.method === 'get' && handler.isArray;
      const resourceName =
        hasParams && !isCollectionGet ? group.identifier.replace(/s$/, '') : group.identifier;
      const handlerName = getHandlerName(handler.method, resourceName);

      // Determine if handler should use collection
      const useCollection =
        !!handler.responseSchema ||
        (handler.method === 'post' && !!handler.requestSchema) ||
        (['put', 'patch', 'delete'].includes(handler.method) && hasParams);

      return {
        isArray: handler.isArray,
        method: handler.method,
        mswPath,
        name: handlerName,
        operationId: handler.operationId,
        path: handler.path,
        pathParams: handler.pathParams,
        requestSchema: handler.requestSchema ? toPascalCase(handler.requestSchema) : undefined,
        responseSchema: handler.responseSchema ? toPascalCase(handler.responseSchema) : undefined,
        statusCode: handler.statusCode,
        useCollection,
      };
    });

    // Determine primary schema (for collection)
    // Prefer GET response schema, fallback to POST request schema
    let primarySchema: string | undefined;
    const getHandler = handlers.find((h) => h.method === 'get');
    const postHandler = handlers.find((h) => h.method === 'post');

    if (getHandler?.responseSchema) {
      primarySchema = getHandler.responseSchema;
    } else if (postHandler?.requestSchema) {
      primarySchema = postHandler.requestSchema;
    }

    // Collect all path params
    const allParams = new Map<string, string>();
    for (const handler of handlers) {
      for (const param of handler.pathParams) {
        allParams.set(param.name, param.type);
      }
    }
    const pathParams = Array.from(allParams.entries()).map(([name, type]) => ({
      name,
      type,
    }));

    // Check if we need mapToQueryCondition
    const needsMapToQuery = handlers.some(
      (h) => ['get', 'put', 'patch', 'delete'].includes(h.method) && h.pathParams.length > 0,
    );

    return {
      ...group,
      handlers,
      needsMapToQuery,
      pathParams,
      primarySchema,
    };
  });
}

export function buildHandlerFiles(
  pathGroups: PathGroupModel[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): HandlerFileModel[] {
  const handlerFiles = pathGroups.map((group) => {
    const filePath = `src/mocks/generated/${group.fileName}`;
    const imports: Import[] = [];

    // Import types first
    const typeImports = new Set<string>();
    for (const handler of group.handlers) {
      if (handler.responseSchema) typeImports.add(toPascalCase(handler.responseSchema));
      if (handler.requestSchema) typeImports.add(toPascalCase(handler.requestSchema));
    }
    if (typeImports.size > 0) {
      // Calculate relative path from handler file to types file
      const fromDir = path.dirname(filePath);
      const relativePath = path.relative(fromDir, config.tsTypesPath);
      imports.push({
        from: relativePath,
        isType: true,
        named: Array.from(typeImports).sort(),
      });
    }

    // Import MSW
    imports.push({ from: 'msw', named: ['HttpResponse', 'http'] });

    // Import Collection and schema
    if (group.primarySchema) {
      imports.push({ from: '@msw/data', named: ['Collection'] });
      imports.push({
        from: './schemas.ts',
        named: [getSchemaVariableName(group.primarySchema)],
      });

      // Combine mapToCollectionItem and mapToQueryCondition into one import
      const configImports = ['mapToCollectionItem'];
      if (group.needsMapToQuery) {
        configImports.push('mapToQueryCondition');
      }
      // Add factory function import for preseeding
      configImports.push(getFactoryFunctionName(group.primarySchema));
      imports.push({
        from: `../config/${group.identifier}.ts`,
        named: configImports,
      });
    }

    return {
      collectionSchema: group.primarySchema,
      collectionSchemaModel: group.primarySchema ? schemas.get(group.primarySchema) : undefined,
      fileName: group.fileName,
      filePath,
      handlers: group.handlers,
      imports,
      pathGroup: group,
    };
  });

  return handlerFiles;
}

export function buildConfigFiles(
  schemas: Map<string, SchemaModel>,
  analysis: SchemaAnalysis,
  config: ResolvedConfig,
  pathGroupModels: PathGroupModel[],
): ConfigFileModel[] {
  const files: ConfigFileModel[] = [];

  // Build config files based on path groups
  for (const pathGroup of pathGroupModels) {
    if (!pathGroup.primarySchema) continue;

    const schema = schemas.get(pathGroup.primarySchema);
    if (!schema || !schema.needsConfig) continue;

    // Skip shared schemas - they go in shared.ts only
    if (analysis.sharedSchemas.has(schema.name)) continue;

    // Use the path group identifier for the file name
    const fileName = getConfigFileName(pathGroup.identifier);
    const filePath = `src/mocks/config/${fileName}`;

    // Determine inline dependencies (used only once)
    const inlineDependencies: SchemaModel[] = [];
    for (const depName of schema.dependencies) {
      const dep = schemas.get(depName);
      if (dep && dep.usageCount === 1) {
        inlineDependencies.push(dep);
      }
    }

    const imports: Import[] = [];

    // Calculate relative path from config file to types file
    const fromDir = path.dirname(filePath);
    const relativePath = path.relative(fromDir, config.tsTypesPath);

    // Import types
    const typeNames = [schema.tsType];
    for (const dep of inlineDependencies) {
      typeNames.push(dep.tsType);
    }
    imports.push({
      from: relativePath,
      isType: true,
      named: typeNames.sort(),
    });

    // Import PathParams type for mapToCollectionItem (always generated)
    imports.push({
      from: 'msw',
      isType: true,
      named: ['PathParams'],
    });

    // Import Condition type if mapToQueryCondition is generated
    if (pathGroup.pathParams.length > 0) {
      imports.push({
        from: '@msw/data',
        isType: true,
        named: ['Condition'],
      });
    }

    // Import shared dependencies
    const sharedDeps = schema.dependencies.filter((d) => analysis.sharedSchemas.has(d));
    if (sharedDeps.length > 0) {
      imports.push({
        from: './shared.ts',
        named: sharedDeps.map((d) => getFactoryFunctionName(d)),
      });
    }

    files.push({
      fileName,
      filePath,
      imports,
      inlineDependencies,
      schema,
    });
  }

  // Add shared.ts if there are shared schemas
  if (analysis.sharedSchemas.size > 0) {
    const sharedSchemaModels = Array.from(analysis.sharedSchemas)
      .map((name) => schemas.get(name)!)
      .filter(Boolean);

    const sharedImports: Import[] = [];

    // Calculate relative path from config file to types file
    const fromDir = path.dirname('src/mocks/config/shared.ts');
    const relativePath = path.relative(fromDir, config.tsTypesPath);

    // Import all shared types
    const sharedTypes = sharedSchemaModels.map((s) => s.tsType).sort();
    if (sharedTypes.length > 0) {
      sharedImports.push({
        from: relativePath,
        isType: true,
        named: sharedTypes,
      });
    }

    // Collect all dependencies of shared schemas that are also shared
    // (for cross-references between shared schemas)
    const sharedDepsNeeded = new Set<string>();
    for (const schema of sharedSchemaModels) {
      for (const dep of schema.dependencies) {
        if (analysis.sharedSchemas.has(dep) && dep !== schema.name) {
          sharedDepsNeeded.add(dep);
        }
      }
    }

    files.push({
      fileName: 'shared.ts',
      filePath: 'src/mocks/config/shared.ts',
      imports: sharedImports,
      inlineDependencies: [],
      schema: sharedSchemaModels[0], // Required by interface, but not used for shared.ts
      sharedSchemas: sharedSchemaModels, // All shared schemas
    });
  }

  return files;
}

export function buildSchemaFile(
  pathGroups: PathGroupModel[],
  config: ResolvedConfig,
): SchemaFileModel {
  const schemaNames = new Set<string>();

  for (const group of pathGroups) {
    if (group.primarySchema) {
      // Store PascalCase schema name for imports
      schemaNames.add(toPascalCase(group.primarySchema));
    }
  }

  const filePath = 'src/mocks/generated/schemas.ts';
  const imports: Import[] = [];

  if (schemaNames.size > 0) {
    // Calculate relative path from schema file to types file
    const fromDir = path.dirname(filePath);
    const relativePath = path.relative(fromDir, config.tsTypesPath);
    imports.push({
      from: relativePath,
      isType: true,
      named: Array.from(schemaNames).sort(),
    });
  }

  return {
    fileName: 'schemas.ts',
    filePath,
    imports,
    // Keep PascalCase for type generics
    schemas: Array.from(schemaNames).sort(),
  };
}

export function buildMainFile(
  handlerFiles: HandlerFileModel[],
  config: ResolvedConfig,
): MainFileModel {
  const imports: Import[] = [];

  // Import delay if needed
  if (config.globalDelay) {
    imports.push({ from: 'msw', named: ['delay'] });
  }

  // Import all handler arrays
  for (const file of handlerFiles) {
    imports.push({
      from: `./${file.fileName}`,
      named: [`${file.pathGroup.identifier}Handlers`],
    });
  }

  return {
    delayValue: config.globalDelay,
    fileName: 'handlers.ts',
    filePath: 'src/mocks/generated/handlers.ts',
    handlerFiles: handlerFiles.map((f) => f.pathGroup.identifier),
    hasDelay: !!config.globalDelay,
    imports,
  };
}
