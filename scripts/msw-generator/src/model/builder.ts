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
import { convertPathParams, toCamelCase, toPascalCase } from '../utils/string-utils.js';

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

function buildSchemaModels(
  schemas: Map<string, ParsedSchema>,
  analysis: SchemaAnalysis,
): Map<string, SchemaModel> {
  const models = new Map<string, SchemaModel>();

  for (const [name, parsed] of schemas) {
    if (!analysis.usedSchemas.has(name)) continue;

    const dep = analysis.dependencies.get(name)!;
    const schema = parsed.schema;

    // Determine schema type
    let type: SchemaModel['type'] = 'object';
    if (schema.type === 'array') {
      type = 'array';
    } else if (schema.type === 'string' && schema.format === 'binary') {
      type = 'binary';
    } else if (schema.enum) {
      type = 'enum';
    } else if (schema.type && schema.type !== 'object') {
      type = 'primitive';
    }

    // Build properties
    const properties: Record<string, PropertyModel> = {};
    if (schema.properties) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        const prop = propSchema as SchemaObject;
        const property: PropertyModel = {
          format: prop.format,
          name: propName,
          required: schema.required?.includes(propName) || false,
          type: prop.type || 'string',
        };

        // Handle $ref (direct schema reference)
        if (prop.$ref) {
          const refName = prop.$ref.split('/').pop() || '';
          property.ref = refName;
          property.type = 'object';

          // Check if the referenced schema is an enum
          const refSchema = schemas.get(refName);
          if (refSchema?.schema.enum) {
            property.enum = refSchema.schema.enum;
            property.type = 'enum';
          }
        }

        // Handle arrays
        if (prop.type === 'array' && prop.items) {
          property.isArray = true;
          const items = prop.items as SchemaObject;

          // Array of $ref
          if (items.$ref) {
            const refName = items.$ref.split('/').pop() || '';
            property.items = refName;
            property.type = 'array';

            // Check if the referenced schema is an enum
            const refSchema = schemas.get(refName);
            if (refSchema?.schema.enum) {
              property.itemsIsEnum = true;
            }
          }
        }

        // Handle inline enums
        if (prop.enum) {
          property.enum = prop.enum;
          property.type = 'enum';
        }

        properties[propName] = property;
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

function buildPathGroupModels(
  pathGroups: PathGroup[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): PathGroupModel[] {
  return pathGroups.map((group) => {
    const handlers: HandlerModel[] = group.handlers.map((handler) => {
      const convertedPath = convertPathParams(handler.path);
      // Prepend baseUrl (defaults to '*')
      const mswPath = config.baseUrl + convertedPath;

      // Use singular name for item routes (with path params)
      const hasParams = handler.pathParams.length > 0;
      const resourceName = hasParams ? group.identifier.replace(/s$/, '') : group.identifier;
      const handlerName = `${handler.method}${toPascalCase(resourceName)}Handler`;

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
    let primarySchema: string | undefined;
    const postHandler = handlers.find((h) => h.method === 'post');
    const getHandler = handlers.find((h) => h.method === 'get');

    if (postHandler?.requestSchema) {
      primarySchema = postHandler.requestSchema;
    } else if (getHandler?.responseSchema) {
      primarySchema = getHandler.responseSchema;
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

function buildHandlerFiles(
  pathGroups: PathGroupModel[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): HandlerFileModel[] {
  return pathGroups.map((group) => {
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
        named: [`${toCamelCase(group.primarySchema)}Schema`],
      });

      // Combine mapToCollectionItem and mapToQueryCondition into one import
      const configImports = ['mapToCollectionItem'];
      if (group.needsMapToQuery) {
        configImports.push('mapToQueryCondition');
      }
      // Add factory function import for preseeding
      configImports.push(`create${toPascalCase(group.primarySchema)}`);
      imports.push({
        from: `../config/${toCamelCase(group.primarySchema)}.ts`,
        named: configImports,
      });
    }

    return {
      collectionSchema: group.primarySchema,
      collectionSchemaModel: group.primarySchema
        ? schemas.get(group.primarySchema.toLowerCase())
        : undefined,
      fileName: group.fileName,
      filePath,
      handlers: group.handlers,
      imports,
      pathGroup: group,
    };
  });
}

function buildConfigFiles(
  schemas: Map<string, SchemaModel>,
  analysis: SchemaAnalysis,
  config: ResolvedConfig,
  pathGroupModels: PathGroupModel[],
): ConfigFileModel[] {
  const files: ConfigFileModel[] = [];

  for (const [_name, schema] of schemas) {
    if (!schema.needsConfig) continue;

    const filePath = `src/mocks/config/${toCamelCase(schema.name)}.ts`;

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

    // Import Condition type from @msw/data if needed for mapToQueryCondition
    const pathGroup = pathGroupModels.find((g) => g.primarySchema === toPascalCase(schema.name));
    if (pathGroup && pathGroup.needsMapToQuery) {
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
        named: sharedDeps.map((d) => `create${d}`),
      });
    }

    files.push({
      fileName: `${toCamelCase(schema.name)}.ts`,
      filePath,
      imports,
      inlineDependencies,
      schema,
    });
  }

  // Add shared.ts if there are shared schemas
  if (analysis.sharedSchemas.size > 0) {
    const sharedImports: Import[] = [];
    const sharedTypes = Array.from(analysis.sharedSchemas);

    if (sharedTypes.length > 0) {
      sharedImports.push({
        from: config.tsTypesPath,
        named: ['type', ...sharedTypes],
      });
    }

    const sharedSchemas = Array.from(analysis.sharedSchemas)
      .map((name) => schemas.get(name)!)
      .filter(Boolean);

    files.push({
      fileName: 'shared.ts',
      filePath: 'src/mocks/config/shared.ts',
      // Just for structure, will generate all
      imports: sharedImports,
      inlineDependencies: [],
      schema: sharedSchemas[0],
    });
  }

  return files;
}

function buildSchemaFile(pathGroups: PathGroupModel[], config: ResolvedConfig): SchemaFileModel {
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

function buildMainFile(handlerFiles: HandlerFileModel[], config: ResolvedConfig): MainFileModel {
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
