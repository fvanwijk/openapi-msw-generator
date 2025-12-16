import { generateHandlerCode } from './handler-generator.js';
import { generateMockFactory } from './mock-factory.js';
import { toCamelCase, toPascalCase } from './string-utils.js';
import type { Handler, OpenAPISchema } from './types.js';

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

  // Check if any handler uses mapToQueryCondition (handlers with params using collections)
  const needsMapToQuery =
    useCollections && handlers.some((h) => h.pathParams && h.pathParams.length > 0);

  // Build imports in sorted order
  const importLines: string[] = [];

  if (useCollections) {
    importLines.push(`import { Collection } from "@msw/data";`);
  }

  importLines.push(`import { HttpResponse, http${delayImport} } from "msw";`);
  importLines.push(``);
  importLines.push(`import type { ${typeName} } from "${typesImportPath}";`);

  const configImports = needsMapToQuery
    ? `import { default${typeName}, mapToQueryCondition } from "./config/${identifierName}";`
    : `import { default${typeName} } from "./config/${identifierName}";`;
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
