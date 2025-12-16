#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

import { parseCliArgs, showHelp } from './cli.js';
import { generateMainHandlerFile, generatePathGroupFile } from './code-generator.js';
import { loadConfig } from './config-loader.js';
import { generateDefaultFile, generateSharedFile } from './mock-factory.js';
import { parseOpenAPI } from './parser.js';
import { generateSchemasFile } from './schema-generator.js';
import { toCamelCase } from './string-utils.js';
import type { OpenAPISchema, OpenAPISpec } from './types.js';

async function main() {
  const options = parseCliArgs();

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  const cwd = process.cwd();
  const fileConfig = await loadConfig(cwd);

  // Merge file config with CLI arguments (CLI takes precedence)
  const config = {
    ...fileConfig,
    ...(options.openApiPath && { openApiPath: options.openApiPath }),
    ...(options.tsTypesPath && { tsTypesPath: options.tsTypesPath }),
    ...(options.baseUrl !== undefined && { baseUrl: options.baseUrl }),
    ...(options.globalDelay !== undefined && {
      globalDelay:
        options.globalDelay === 'true'
          ? true
          : options.globalDelay === 'false'
          ? false
          : Number(options.globalDelay),
    }),
    ...(options.clean !== undefined && { clean: options.clean }),
    ...(options.force !== undefined && { force: options.force }),
    ...(options.postHook && { postHooks: options.postHook }),
  };

  const openApiPath = path.isAbsolute(config.openApiPath)
    ? config.openApiPath
    : path.join(cwd, config.openApiPath);

  if (!fs.existsSync(openApiPath)) {
    console.error(`Error: OpenAPI file not found at ${openApiPath}`);
    process.exit(1);
  }

  const spec: OpenAPISpec = JSON.parse(fs.readFileSync(openApiPath, 'utf-8'));
  const { handlers, schemas } = parseOpenAPI(spec);
  const baseUrl = config.baseUrl !== undefined ? config.baseUrl : '*';

  const mocksDir = path.join(cwd, 'src', 'mocks');
  const generatedDir = path.join(mocksDir, 'generated');

  if (!fs.existsSync(mocksDir)) {
    fs.mkdirSync(mocksDir, { recursive: true });
  }

  if (!fs.existsSync(generatedDir)) {
    fs.mkdirSync(generatedDir, { recursive: true });
  }

  // Clean generated files if clean flag is set
  if (config.clean) {
    console.log('🗑️  Cleaning generated mock files...');
    // Clean the generated directory completely
    if (fs.existsSync(generatedDir)) {
      fs.rmSync(generatedDir, { force: true, recursive: true });
      fs.mkdirSync(generatedDir, { recursive: true });
    }

    // Clean config directory only when both clean AND force are set
    if (config.force) {
      const configDir = path.join(mocksDir, 'config');
      if (fs.existsSync(configDir)) {
        fs.rmSync(configDir, { force: true, recursive: true });
        fs.mkdirSync(configDir, { recursive: true });
      }
    }
  }

  // Generate combined files (handlers + mocks) grouped by path
  const pathNameMap = new Map<string, string>(); // Map of fileName -> identifierName
  const usePerHandlerDelay = config.globalDelay === false;

  // Collect all schemas (request and response) used by each path group
  const pathSchemas = new Map<string, Set<string>>();
  const schemaPathParams = new Map<string, Set<string>>();

  for (const [pathKey, pathHandlers] of handlers.entries()) {
    const schemasInPath = new Set<string>();
    const pathParamNames = new Set<string>();

    for (const handler of pathHandlers) {
      if (handler.responseSchema) {
        schemasInPath.add(handler.responseSchema);
      }
      if (handler.requestSchema) {
        schemasInPath.add(handler.requestSchema);
      }
      if (handler.pathParams) {
        handler.pathParams.forEach((param) => pathParamNames.add(param.name));
      }
    }

    pathSchemas.set(pathKey, schemasInPath);

    // Store path params for each schema in this path
    for (const schemaName of schemasInPath) {
      if (!schemaPathParams.has(schemaName)) {
        schemaPathParams.set(schemaName, new Set());
      }
      pathParamNames.forEach((param) => schemaPathParams.get(schemaName)!.add(param));
    }
  }

  // Find all schemas that are actually used in handlers (response schemas and their dependencies)
  const usedSchemas = new Set<string>();

  function extractSchemaNameFromRef(ref: string): string | null {
    const match = ref.match(/#\/components\/schemas\/(.+)$/);
    return match ? match[1] : null;
  }

  function collectDependencies(schemaName: string) {
    if (usedSchemas.has(schemaName)) return;

    const schema = schemas[schemaName];
    if (!schema || schema.enum) return;

    usedSchemas.add(schemaName);

    // Recursively collect dependencies from properties
    if (schema.properties) {
      for (const propSchema of Object.values(schema.properties)) {
        if (propSchema.$ref) {
          const refName = extractSchemaNameFromRef(propSchema.$ref);
          if (refName) collectDependencies(refName);
        }
        if (propSchema.type === 'array' && propSchema.items?.$ref) {
          const refName = extractSchemaNameFromRef(propSchema.items.$ref);
          if (refName) collectDependencies(refName);
        }
      }
    }
  }

  // Collect all response schemas and their dependencies
  // Also collect request schemas when used for collections (POST-only paths)
  for (const [_pathKey, pathHandlers] of handlers.entries()) {
    const hasResponseSchema = pathHandlers.some((h) => h.responseSchema);
    const postHandler = pathHandlers.find((h) => h.method === 'post');

    for (const handler of pathHandlers) {
      if (handler.responseSchema) {
        collectDependencies(handler.responseSchema);
      }
    }

    // If no response schemas but there's a POST with request schema, collect it for the collection
    if (!hasResponseSchema && postHandler?.requestSchema) {
      collectDependencies(postHandler.requestSchema);
    }
  }

  // Generate individual default files in config directory
  const configDir = path.join(mocksDir, 'config');
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  // Calculate relative import paths from generated locations to types file
  const tsTypesAbsolutePath = path.isAbsolute(config.tsTypesPath)
    ? config.tsTypesPath
    : path.join(cwd, config.tsTypesPath);

  // For imports in TypeScript files, we need paths relative to the file location, not the directory
  // So we calculate relative to the directory and ensure it starts with ./ or ../
  let tsTypesPathFromGenerated = path
    .relative(generatedDir, tsTypesAbsolutePath)
    .replace(/\\/g, '/');
  let tsTypesPathFromConfig = path.relative(configDir, tsTypesAbsolutePath).replace(/\\/g, '/');

  // Ensure paths start with ./ or ../
  if (!tsTypesPathFromGenerated.startsWith('.')) {
    tsTypesPathFromGenerated = './' + tsTypesPathFromGenerated;
  }
  if (!tsTypesPathFromConfig.startsWith('.')) {
    tsTypesPathFromConfig = './' + tsTypesPathFromConfig;
  }

  // Generate schemas file
  const schemasContent = generateSchemasFile(schemas, tsTypesPathFromGenerated, usedSchemas);
  const schemasPath = path.join(generatedDir, 'schemas.ts');
  fs.writeFileSync(schemasPath, schemasContent);
  console.log(`Generated ${path.relative(cwd, schemasPath)}`);

  // Collect all response schemas (schemas that will have their own config files)
  const responseSchemas = new Set<string>();
  for (const [pathKey, pathHandlers] of handlers.entries()) {
    const getHandler = pathHandlers.find((h) => h.method === 'get');
    const schemasInPath = pathSchemas.get(pathKey) || new Set<string>();
    const primarySchema = getHandler?.responseSchema || Array.from(schemasInPath)[0];
    if (primarySchema) {
      responseSchemas.add(primarySchema);
    }
  }

  // Count dependency usage to determine shared vs inline schemas
  const dependencyUsageCount = new Map<string, number>();

  function countDependencies(schema: OpenAPISchema, visited = new Set<string>()) {
    if (!schema) return;

    if (schema.$ref) {
      const refName = schema.$ref.match(/#\/components\/schemas\/(.+)$/)?.[1];
      const refSchema = refName && schemas[refName];
      if (
        refName &&
        refSchema &&
        !refSchema.enum &&
        refSchema.properties &&
        !responseSchemas.has(refName)
      ) {
        // Avoid counting circular refs
        if (!visited.has(refName)) {
          dependencyUsageCount.set(refName, (dependencyUsageCount.get(refName) || 0) + 1);
          visited.add(refName);
          countDependencies(refSchema, visited);
        }
      }
    }

    if (schema.properties) {
      Object.values(schema.properties).forEach((prop: OpenAPISchema) =>
        countDependencies(prop, visited),
      );
    }

    if (schema.items) {
      countDependencies(schema.items, visited);
    }
  }

  for (const schemaName of responseSchemas) {
    countDependencies(schemas[schemaName]);
  }

  // Schemas used by 2+ response schemas go in shared.ts
  const sharedSchemas = new Set<string>();
  for (const [depName, count] of dependencyUsageCount.entries()) {
    if (count > 1) {
      sharedSchemas.add(depName);
    }
  }

  // Generate shared.ts with factory functions for multi-use dependencies
  if (sharedSchemas.size > 0) {
    const sharedContent = generateSharedFile(schemas, sharedSchemas, tsTypesPathFromConfig);
    const sharedPath = path.join(configDir, 'shared.ts');
    fs.writeFileSync(sharedPath, sharedContent);
    console.log(`Generated ${path.relative(cwd, sharedPath)}`);
  }

  // Generate config and handler files per path group
  for (const [pathKey, pathHandlers] of handlers.entries()) {
    // Generate a file for each path
    // Remove path parameters from the filename but keep them in the identifier for export names
    const sanitizedPath = pathKey
      .replace(/^\//, '')
      .replace(/\{[^}]+\}/g, '') // Remove {param} style parameters
      .replace(/:[^/]+/g, '') // Remove :param style parameters
      .replace(/\//g, '-')
      .replace(/--+/g, '-')
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens

    const identifierName = toCamelCase(sanitizedPath || 'root');
    const fileName = identifierName;
    pathNameMap.set(fileName, identifierName);

    // Collect schemas and path params for this path group
    const pathParamsInPath = new Set<string>();
    for (const handler of pathHandlers) {
      if (handler.pathParams) {
        handler.pathParams.forEach((param) => pathParamsInPath.add(param.name));
      }
    }

    // Get the primary schema (GET response schema or any response schema)
    const getHandler = pathHandlers.find((h) => h.method === 'get');
    // Only consider response schemas, not request schemas
    const responseSchemaInPath = pathHandlers.find((h) => h.responseSchema)?.responseSchema;
    // If no response schema, use POST request schema as fallback for collection-based endpoints
    const postHandler = pathHandlers.find((h) => h.method === 'post');
    const fallbackRequestSchema = !responseSchemaInPath && postHandler?.requestSchema;
    const primarySchema =
      getHandler?.responseSchema || responseSchemaInPath || fallbackRequestSchema;

    if (primarySchema && schemas[primarySchema]) {
      // Generate config file for this path group
      const configFileName = `${fileName}.ts`;
      const configFilePath = path.join(configDir, configFileName);

      if (!fs.existsSync(configFilePath) || config.force) {
        const needsMapToQuery = pathParamsInPath.size > 0;
        const configContent = generateDefaultFile(
          primarySchema,
          schemas[primarySchema],
          schemas,
          tsTypesPathFromConfig,
          pathParamsInPath,
          needsMapToQuery,
          responseSchemas,
          sharedSchemas,
        );
        fs.writeFileSync(configFilePath, configContent);
        console.log(`Generated ${path.relative(cwd, configFilePath)}`);
      }
    }

    const combinedContent = generatePathGroupFile(
      pathKey,
      pathHandlers,
      baseUrl,
      schemas,
      tsTypesPathFromGenerated,
      usePerHandlerDelay,
      identifierName,
    );

    const fileNameWithExt = `${fileName}.ts`;
    const filePath = path.join(generatedDir, fileNameWithExt);
    fs.writeFileSync(filePath, combinedContent);
    console.log(`Generated ${path.relative(cwd, filePath)}`);
  }

  // Generate main handlers file
  const mainHandlerContent = generateMainHandlerFile(pathNameMap, config.globalDelay ?? true);
  const handlersPath = path.join(generatedDir, 'handlers.ts');
  fs.writeFileSync(handlersPath, mainHandlerContent);
  console.log(`Generated ${path.relative(cwd, handlersPath)}`);

  console.log('\n✅ MSW handlers and mocks generated successfully!');

  // Run post hooks if configured
  if (config.postHooks && config.postHooks.length > 0) {
    console.log('\n📦 Running post hooks...');
    for (const hook of config.postHooks) {
      console.log(`Running: ${hook}`);
      try {
        execSync(hook, { cwd, stdio: 'inherit' });
      } catch {
        console.error(`Warning: Post hook failed: ${hook}`);
      }
    }
  }
}

main().catch((error) => {
  console.error('Error generating handlers:', error);
  process.exit(1);
});
