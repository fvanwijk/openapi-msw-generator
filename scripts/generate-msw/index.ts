#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

import commandLineArgs from 'command-line-args';
import commandLineUsage from 'command-line-usage';

import { generateCombinedFile, generateMainHandlerFile } from './code-generator.js';
import { loadConfig } from './config-loader.js';
import { generateDefaultFile } from './mock-factory.js';
import { parseOpenAPI } from './parser.js';
import { generateSchemasFile } from './schema-generator.js';
import { toCamelCase } from './string-utils.js';
import type { OpenAPISpec } from './types.js';

const optionDefinitions = [
  {
    alias: 'h',
    description: 'Display this usage guide',
    name: 'help',
    type: Boolean,
  },
  {
    description: 'Path to the OpenAPI specification file',
    name: 'openApiPath',
    type: String,
  },
  {
    description: 'Path to the generated TypeScript types',
    name: 'tsTypesPath',
    type: String,
  },
  {
    description: 'Base URL prefix for handler paths. Default: * (matches any origin)',
    name: 'baseUrl',
    type: String,
  },
  {
    description: 'Global delay for all handlers (true, false, or number in ms). Default: true',
    name: 'globalDelay',
    type: String,
  },
  {
    description: 'Clean all generated files before regenerating (preserves browser.ts)',
    name: 'clean',
    type: Boolean,
  },
  {
    alias: 'f',
    description: 'Force regeneration of config files even if they exist',
    name: 'force',
    type: Boolean,
  },
  {
    description: 'Command to run after generation (can be specified multiple times)',
    multiple: true,
    name: 'postHook',
    type: String,
  },
];

const sections = [
  {
    content: 'Generates MSW request handlers and mock data from an OpenAPI specification.',
    header: 'MSW Handler Generator',
  },
  {
    header: 'Options',
    optionList: optionDefinitions,
  },
  {
    content: [
      {
        desc: '1. Generate with config file',
        example: '$ npm run generate:msw',
      },
      {
        desc: '2. Override config with CLI arguments',
        example: '$ npm run generate:msw -- --openApiPath=./api.json --force',
      },
      {
        desc: '3. Clean and regenerate everything',
        example: '$ npm run generate:msw -- --clean --force',
      },
      {
        desc: '4. Add custom post hooks',
        example: '$ npm run generate:msw -- --postHook="prettier --write src/mocks/**"',
      },
    ],
    header: 'Examples',
  },
];

async function main() {
  const options = commandLineArgs(optionDefinitions);

  if (options.help) {
    const usage = commandLineUsage(sections);
    console.log(usage);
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

  if (!fs.existsSync(mocksDir)) {
    fs.mkdirSync(mocksDir, { recursive: true });
  }

  // Clean generated files if clean flag is set
  if (config.clean) {
    console.log('🗑️  Cleaning generated mock files...');
    const entries = fs.readdirSync(mocksDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(mocksDir, entry.name);
      // Never delete browser.ts
      if (entry.name === 'browser.ts') continue;

      if (entry.isDirectory()) {
        fs.rmSync(fullPath, { force: true, recursive: true });
      } else {
        fs.unlinkSync(fullPath);
      }
    }
  }

  // Generate combined files (handlers + mocks) grouped by schema
  const schemaNameMap = new Map<string, string>(); // Map of fileName -> identifierName
  const usePerHandlerDelay = config.globalDelay === false;

  // Collect path parameters for each schema
  const schemaPathParams = new Map<string, Set<string>>();
  for (const [schemaName, schemaHandlers] of handlers.entries()) {
    if (schemaName === 'default' || !schemas[schemaName]) continue;

    const pathParamNames = new Set<string>();
    for (const handler of schemaHandlers) {
      if (handler.pathParams) {
        handler.pathParams.forEach((param) => pathParamNames.add(param.name));
      }
    }
    schemaPathParams.set(schemaName, pathParamNames);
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
  for (const schemaHandlers of handlers.values()) {
    for (const handler of schemaHandlers) {
      if (handler.responseSchema) {
        collectDependencies(handler.responseSchema);
      }
    }
  }

  // Generate schemas file
  const schemasContent = generateSchemasFile(schemas, config.tsTypesPath, usedSchemas);
  const schemasPath = path.join(mocksDir, 'schemas.ts');
  fs.writeFileSync(schemasPath, schemasContent);
  console.log(`Generated ${path.relative(cwd, schemasPath)}`);

  // Generate individual default files in config directory
  const configDir = path.join(mocksDir, 'config');
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  for (const [schemaName, schema] of Object.entries(schemas)) {
    // Skip enum schemas - they don't need config files
    if (schema.enum) continue;

    // Skip schemas that are not used in any handlers
    if (!usedSchemas.has(schemaName)) continue;

    const identifierName = toCamelCase(schemaName);
    const configFileName = `${identifierName}.ts`;
    const configFilePath = path.join(configDir, configFileName);

    // Generate file if it doesn't exist (won't overwrite manual edits)
    // Or if force flag is set, always regenerate
    if (!fs.existsSync(configFilePath) || config.force) {
      const pathParams = schemaPathParams.get(schemaName) || new Set<string>();
      const needsMapToQuery = pathParams.size > 0;
      const defaultContent = generateDefaultFile(
        schemaName,
        schema,
        schemas,
        config.tsTypesPath,
        pathParams,
        needsMapToQuery,
      );
      fs.writeFileSync(configFilePath, defaultContent);
      console.log(`Generated ${path.relative(cwd, configFilePath)}`);
    }
  }

  for (const [schemaName, schemaHandlers] of handlers.entries()) {
    if (schemaName === 'default') {
      // Skip default group (handlers without schemas)
      continue;
    }

    if (!schemas[schemaName]) {
      // Skip if no schema found
      continue;
    }

    const identifierName = toCamelCase(schemaName);
    const fileName = identifierName; // Use sanitized name as file name
    schemaNameMap.set(fileName, identifierName);

    const combinedContent = generateCombinedFile(
      schemaName,
      schemaHandlers,
      baseUrl,
      schemas[schemaName],
      schemas,
      config.tsTypesPath,
      usePerHandlerDelay,
      true, // Enable collections with generated schemas
    );
    const fileNameWithExt = `${fileName}.ts`;
    const schemaPath = path.join(mocksDir, fileNameWithExt);
    fs.writeFileSync(schemaPath, combinedContent);
    console.log(`Generated ${path.relative(cwd, schemaPath)}`);
  }

  // Generate main handlers file
  const mainHandlerContent = generateMainHandlerFile(schemaNameMap, config.globalDelay ?? true);
  const handlersPath = path.join(mocksDir, 'handlers.ts');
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
