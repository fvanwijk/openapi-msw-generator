import { generateHandlerCode } from './handler-generator.js';
import { toCamelCase, toPascalCase } from './string-utils.js';
import type { Handler, OpenAPISchema } from './types.js';

export function generatePathGroupFile(
  pathKey: string,
  handlers: Handler[],
  baseUrl: string,
  allSchemas: Record<string, OpenAPISchema>,
  typesImportPath: string,
  usePerHandlerDelay: boolean = false,
  pathIdentifier: string,
): string {
  const delayImport = usePerHandlerDelay ? ', delay' : '';

  // Collect all unique schemas used in this path group
  const responseSchemas = new Set<string>();
  const requestSchemas = new Set<string>();
  let needsMapToQuery = false;

  for (const handler of handlers) {
    if (handler.responseSchema) {
      responseSchemas.add(handler.responseSchema);
    }
    if (handler.requestSchema) {
      requestSchemas.add(handler.requestSchema);
    }
    // mapToQueryCondition is only used by DELETE/PUT/PATCH/GET with params
    if (
      handler.pathParams &&
      handler.pathParams.length > 0 &&
      ['delete', 'put', 'patch', 'get'].includes(handler.method)
    ) {
      needsMapToQuery = true;
    }
  }

  // Use the GET response schema as the primary collection, or first available response schema
  const getHandler = handlers.find((h) => h.method === 'get');
  const primarySchema = getHandler?.responseSchema || Array.from(responseSchemas)[0];

  // If no response schema but there's a POST with request schema, use request schema for collection
  const postHandler = !primarySchema && handlers.find((h) => h.method === 'post');
  const fallbackSchema = postHandler?.requestSchema;

  if (!primarySchema && !fallbackSchema) {
    // No schemas at all - generate handlers without collections
    return generateHandlersWithoutCollection(
      handlers,
      baseUrl,
      typesImportPath,
      usePerHandlerDelay,
      pathIdentifier,
    );
  }

  const schemaToUse = primarySchema || fallbackSchema!;
  const schema = allSchemas[schemaToUse];
  const typeName = toPascalCase(schemaToUse);
  const schemaIdentifier = toCamelCase(schemaToUse);
  const collectionName = `${schemaIdentifier}Collection`;
  const schemaVarName = `${schemaIdentifier}Schema`;

  // Build imports
  const importLines: string[] = [];
  importLines.push(`import { Collection } from '@msw/data';`);
  importLines.push(`import { HttpResponse, http${delayImport} } from 'msw';`);
  importLines.push(``);

  // Import all schema types
  const allSchemaNames = new Set([...responseSchemas, ...requestSchemas]);
  const typeImports = Array.from(allSchemaNames).map((s) => toPascalCase(s));
  importLines.push(`import type { ${typeImports.join(', ')} } from '${typesImportPath}';`);

  // Import config for primary schema - create function, mapToCollectionItem, and optionally mapToQueryCondition
  const imports = [`create${typeName}`, 'mapToCollectionItem'];
  if (needsMapToQuery) {
    imports.push('mapToQueryCondition');
  }
  const configImports = `import { ${imports.join(', ')} } from '../config/${pathIdentifier}';`;
  importLines.push(configImports);

  // Import schema from schemas file
  importLines.push(`import { ${schemaVarName} } from './schemas';`);

  const allImports = importLines.join('\n');

  // Generate collection (no need to generate mock factory here - it's in config now)
  const hasId = schema.properties?.id !== undefined;
  const idType = schema.properties?.id?.type;
  let idOverride = '';
  if (hasId) {
    const idValue = idType === 'number' || idType === 'integer' ? 'i + 1' : 'String(i + 1)';
    idOverride = `{ id: ${idValue} }, i`;
  } else {
    idOverride = '{}, i';
  }

  const createCall = `create${typeName}(${idOverride})`;
  const collectionInit = `export const ${collectionName} = new Collection({ schema: ${schemaVarName} });\nawait ${collectionName}.createMany(5, (i) => ${createCall});`;

  // Generate handlers - use schemaIdentifier for collection operations
  const handlerCodes = handlers.map((handler) =>
    generateHandlerCode(handler, baseUrl, usePerHandlerDelay, true, schemaIdentifier),
  );

  // Create export array - use pathIdentifier for the export name
  const exportArray = `export const ${pathIdentifier}Handlers = [\n  ${handlers
    .map((h) => h.name)
    .join(',\n  ')},\n];`;

  // Don't include mockFactory - it's now in config file
  const parts = [allImports, collectionInit, ...handlerCodes, exportArray];
  return parts.join('\n\n') + '\n';
}

function generateHandlersWithoutCollection(
  handlers: Handler[],
  baseUrl: string,
  typesImportPath: string,
  usePerHandlerDelay: boolean,
  identifierName: string,
): string {
  const delayImport = usePerHandlerDelay ? ', delay' : '';

  // Collect all schema types used
  const allSchemaNames = new Set<string>();
  for (const handler of handlers) {
    if (handler.responseSchema) allSchemaNames.add(handler.responseSchema);
    if (handler.requestSchema) allSchemaNames.add(handler.requestSchema);
  }

  const importLines: string[] = [];
  importLines.push(`import { HttpResponse, http${delayImport} } from 'msw';`);

  if (allSchemaNames.size > 0) {
    importLines.push(``);
    const typeImports = Array.from(allSchemaNames).map((s) => toPascalCase(s));
    importLines.push(`import type { ${typeImports.join(', ')} } from '${typesImportPath}';`);
  }

  const allImports = importLines.join('\n');

  // Generate handlers without collections
  const handlerCodes = handlers.map((handler) =>
    generateHandlerCode(handler, baseUrl, usePerHandlerDelay, false, ''),
  );

  const exportArray = `export const ${identifierName}Handlers = [\n  ${handlers
    .map((h) => h.name)
    .join(',\n  ')},\n];`;

  const parts = [allImports, ...handlerCodes, exportArray];
  return parts.join('\n\n') + '\n';
}

export function generateCombinedFile(
  schemaName: string,
  handlers: Handler[],
  baseUrl: string,
  schema: OpenAPISchema,
  allSchemas: Record<string, OpenAPISchema>,
  typesImportPath: string,
  usePerHandlerDelay: boolean = false,
  useCollections: boolean = true,
): string {
  const typeName = toPascalCase(schemaName);
  const identifierName = toCamelCase(schemaName); // Sanitized name for identifiers
  const delayImport = usePerHandlerDelay ? ', delay' : '';

  const schemaVarName = `${identifierName}Schema`;

  // Check if any handler uses mapToQueryCondition (DELETE/PUT/PATCH/GET with params using collections)
  const needsMapToQuery =
    useCollections &&
    handlers.some(
      (h) =>
        h.pathParams &&
        h.pathParams.length > 0 &&
        ['delete', 'put', 'patch', 'get'].includes(h.method),
    );

  // Build imports in sorted order
  const importLines: string[] = [];

  if (useCollections) {
    importLines.push(`import { Collection } from "@msw/data";`);
  }

  importLines.push(`import { HttpResponse, http${delayImport} } from "msw";`);
  importLines.push(``);
  importLines.push(`import type { ${typeName} } from "${typesImportPath}";`);

  const configImports = needsMapToQuery
    ? `import { default${typeName}, mapToQueryCondition } from "../config/${identifierName}";`
    : `import { default${typeName} } from "../config/${identifierName}";`;
  importLines.push(configImports);

  if (useCollections) {
    importLines.push(`import { ${schemaVarName} } from "./schemas";`);
  }

  const allImports = importLines.join('\n');

  // Collection initialization code
  let collectionInit = '';
  if (useCollections) {
    const hasId = schema.properties?.id !== undefined;
    const idType = schema.properties?.id?.type;

    let idOverride = '';
    if (hasId) {
      const idValue = idType === 'number' || idType === 'integer' ? 'i + 1' : 'String(i + 1)';
      idOverride = `{ id: ${idValue} }, i`;
    } else {
      idOverride = '{}, i';
    }

    const createCall = `create${typeName}(${idOverride})`;
    collectionInit = `export const ${identifierName}Collection = new Collection({ schema: ${schemaVarName} });\nawait ${identifierName}Collection.createMany(5, (i) => ${createCall});`;
  }

  // Generate mock factories
  const mockFactory = generateMockFactory(schemaName);

  // Generate handlers
  const useCollection = useCollections;
  const handlerCodes = handlers.map((handler) =>
    generateHandlerCode(handler, baseUrl, usePerHandlerDelay, useCollection, identifierName),
  );

  const exportArray = `export const ${identifierName}Handlers = [\n  ${handlers
    .map((h) => h.name)
    .join(',\n  ')},\n];`;

  const parts = [allImports, mockFactory];
  if (collectionInit) parts.push(collectionInit);
  parts.push(...handlerCodes, exportArray);

  return parts.join('\n\n') + '\n';
}

export function generateMainHandlerFile(
  schemaNameMap: Map<string, string>, // Map of fileName -> identifierName
  globalDelay: boolean | number = true,
): string {
  const identifierNames = Array.from(schemaNameMap.values());

  const localImports = Array.from(schemaNameMap.entries())
    .map(
      ([fileName, identifierName]) => `import { ${identifierName}Handlers } from "./${fileName}";`,
    )
    .join('\n');

  let delayHandler = '';
  let handlersList = '';
  let allImports = '';

  if (globalDelay !== false) {
    const delayValue = globalDelay === true ? '' : `${globalDelay}`;

    // External imports first, then empty line, then local imports
    allImports = `import { delay, http } from "msw";\n\n${localImports}`;

    delayHandler = `\nexport const delayHandler = http.all("*", async () => {\n  await delay(${delayValue});\n});`;

    handlersList = `\nexport const handlers = [\n  delayHandler,\n  ${identifierNames
      .map((name) => `...${name}Handlers`)
      .join(',\n  ')},\n];\n`;
  } else {
    allImports = localImports;
    handlersList = `\nexport const handlers = [\n  ${identifierNames
      .map((name) => `...${name}Handlers`)
      .join(',\n  ')},\n];\n`;
  }

  return globalDelay !== false
    ? `${allImports}${delayHandler}\n${handlersList}`
    : `${allImports}\n${handlersList}`;
}
