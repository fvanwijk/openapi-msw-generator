import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import { type SchemaAnalysis, extractRefName } from '../../parser/schema-analyzer.js';
import type { ParsedSchema, SchemaObject } from '../../parser/types.js';
import {
  convertPathParams,
  getConfigFileName,
  getFactoryFunctionName,
  getHandlerName,
  getSchemaVariableName,
  toPascalCase,
} from '../../utils/string-utils.js';
import type {
  ConfigFileModel,
  FactoriesFileModel,
  GenerationModel,
  HandlerFileModel,
  HandlerModel,
  Import,
  MainFileModel,
  PathGroupModel,
  PropertyModel,
  SchemaFileModel,
  SchemaModel,
} from '../types.js';

/**
 * Recursively resolve the non-null type from a property schema.
 * Handles cases like:
 * - { type: ["null", "number"] }
 * - { oneOf: [{ type: "null" }, { type: "boolean" }] }
 * - { oneOf: [{ type: "null" }, { $ref: "..." }] }
 */
export const resolveProperty = (
  prop: SchemaObject, // Property resolved so far
  propName: string,
  schemas: Map<string, ParsedSchema>,
  isArray = false,
): PropertyModel => {
  const defaultPropModel = {
    format: prop.format,
    name: propName,
    required: prop.required?.includes(propName) || false,
  };

  // Unwrap arrays
  if (prop.type === 'array' && prop.items) {
    return resolveProperty(prop.items, propName, schemas, true);
  }

  // Enum wins from type
  if (prop.enum) {
    return { ...defaultPropModel, enum: prop.enum, isArray, type: 'enum' };
  }

  // Singular type is resolved, return the final value
  if (prop.type && !Array.isArray(prop.type)) {
    return { ...defaultPropModel, isArray, type: prop.type };
  }

  if (prop.$ref) {
    // Try to resolve the referenced schema to determine its type
    const refName = extractRefName(prop.$ref);
    const referencedSchema = refName ? schemas.get(refName)?.schema : undefined;

    // Enum reference
    if (referencedSchema?.enum) {
      return {
        ...defaultPropModel,
        enum: referencedSchema.enum,
        isArray,
        ref: refName,
        type: 'enum',
      };
    }

    // Primitive reference
    if (referencedSchema?.type && referencedSchema.type !== 'object') {
      return {
        ...defaultPropModel,
        enum: referencedSchema.enum,
        format: referencedSchema.format,
        isArray,
        ref: refName,
        type: referencedSchema.type,
      };
    }

    // Fallback, assume it's an object reference
    return {
      ...defaultPropModel,
      isArray,
      ref: refName,
      type: 'ref',
    };
  }

  // Handle type arrays like ["null", "number"]
  if (Array.isArray(prop.type)) {
    const nonNullType = prop.type.find((t) => t !== 'null');
    return resolveProperty({ ...prop, type: nonNullType || 'null' }, propName, schemas, isArray);
  }

  // Handle oneOf like [{ type: "null" }, { type: "boolean" }]
  if (prop.oneOf) {
    const nonNullType = prop.oneOf.find((t) => (t as SchemaObject).type !== 'null');

    return resolveProperty(
      { ...prop, ...(nonNullType ?? { type: 'null' }) },
      propName,
      schemas,
      isArray,
    );
  }

  // Fallback
  return { ...defaultPropModel, isArray, type: 'string' };
};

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
  const configFiles = buildConfigFiles(schemaModels, config, pathGroupModels);
  const factoriesFile = buildFactoriesFile(schemaModels, analysis, config);
  const schemaFile = buildSchemaFile(pathGroupModels, config);
  const mainFile = buildMainFile(handlerFiles, config);

  return {
    config,
    files: {
      configs: configFiles,
      factories: factoriesFile,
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

    // Build properties
    const properties: Record<string, PropertyModel> = {};
    if (schema.properties) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        properties[propName] = resolveProperty(propSchema as SchemaObject, propName, schemas);
      }
    }

    models.set(name, {
      dependencies: Array.from(dep.dependencies),
      enumValues: schema.enum,
      format: schema.format,
      name,
      properties: Object.keys(properties).length > 0 ? properties : undefined,
      tsType: toPascalCase(name),
      type: schema.type, // TODO: support more than object and array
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
        requestSchema: handler.requestSchema ? handler.requestSchema : undefined,
        responseSchema: handler.responseSchema ? handler.responseSchema : undefined,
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

    const needsMapToQueryCondition = handlers.some(
      (h) => ['get', 'put', 'patch', 'delete'].includes(h.method) && h.pathParams.length > 0, // Request schema is not used in this mapper
    );
    const needsMapToCollectionItem = handlers.some(
      (h) =>
        ['post', 'put', 'patch'].includes(h.method) && (h.pathParams.length > 0 || h.requestSchema),
    );

    return {
      ...group,
      handlers,
      needsMapToCollectionItem,
      needsMapToQueryCondition,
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
      const configImports = [];
      if (group.needsMapToCollectionItem) {
        configImports.push('mapToCollectionItem');
      }
      if (group.needsMapToQueryCondition) {
        configImports.push('mapToQueryCondition');
      }
      if (configImports.length) {
        imports.push({
          from: `../config/${group.identifier}.ts`,
          named: configImports,
        });
      }

      // Import factory function from factories.ts (all dependencies are now shared)
      const schema = schemas.get(group.primarySchema);
      if (schema?.type === 'object') {
        imports.push({
          from: '../config/factories.ts',
          named: [getFactoryFunctionName(group.primarySchema)],
        });
      }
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
  config: ResolvedConfig,
  pathGroupModels: PathGroupModel[],
): ConfigFileModel[] {
  const files: ConfigFileModel[] = [];
  // Build config files based on path groups
  for (const pathGroup of pathGroupModels) {
    if (!pathGroup.primarySchema) continue;

    const schema = schemas.get(pathGroup.primarySchema);
    if (!schema || (!pathGroup.needsMapToCollectionItem && !pathGroup.needsMapToQueryCondition))
      continue;

    // Use the path group identifier for the file name
    const fileName = getConfigFileName(pathGroup.identifier);
    const filePath = `src/mocks/config/${fileName}`;

    // No more inline dependencies, all dependencies are shared
    const imports: Import[] = [];

    // Calculate relative path from config file to types file
    const fromDir = path.dirname(filePath);
    const relativePath = path.relative(fromDir, config.tsTypesPath);

    const requestSchemasSet = new Set<SchemaModel>();
    for (const handler of pathGroup.handlers) {
      if (handler.requestSchema) {
        const reqSchema = schemas.get(handler.requestSchema);
        if (reqSchema) {
          requestSchemasSet.add(reqSchema);
        }
      }
    }
    const requestSchemas = Array.from(requestSchemasSet);

    // Ensure unique type names (avoid duplicates)
    const typeNames = new Set<string>(requestSchemas.map((s) => s.tsType));
    typeNames.add(schema.tsType);

    // Import only the schema type
    imports.push({
      from: relativePath,
      isType: true,
      named: Array.from(typeNames).toSorted(),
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

    // Import the main factory function from factories.ts for this schema
    if (schema.type === 'object') {
      imports.push({
        from: './factories.ts',
        named: [getFactoryFunctionName(schema.name)],
      });
    }

    files.push({
      fileName,
      filePath,
      imports,
      requestSchemas,
      schema,
    });
  }

  return files;
}

export function buildFactoriesFile(
  schemas: Map<string, SchemaModel>,
  analysis: SchemaAnalysis,
  config: ResolvedConfig,
): FactoriesFileModel | undefined {
  if (analysis.usedSchemas.size > 0) {
    const sharedSchemaModels = Array.from(analysis.usedSchemas)
      .map((name) => {
        const schema = schemas.get(name);
        return schema?.type === 'object' ? schema : undefined;
      })
      .filter((s) => !!s);

    const sharedImports: Import[] = [];

    // Calculate relative path from config file to types file
    const fromDir = path.dirname('src/mocks/config/factories.ts');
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

    return {
      fileName: 'factories.ts',
      filePath: 'src/mocks/config/factories.ts',
      imports: sharedImports,
      schemas: sharedSchemaModels,
    };
  }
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
