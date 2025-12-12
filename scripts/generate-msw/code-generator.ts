import type { Handler } from "./types.js";
import { toPascalCase, toCamelCase } from "./string-utils.js";
import { generateMockFactory } from "./mock-factory.js";
import { generateHandlerCode } from "./handler-generator.js";

export function generateCombinedFile(
  schemaName: string,
  handlers: Handler[],
  baseUrl: string,
  schema: any,
  allSchemas: Record<string, any>,
  typesImportPath: string,
  usePerHandlerDelay: boolean = false,
  zodSchemasPath?: string
): string {
  const typeName = toPascalCase(schemaName);
  const identifierName = toCamelCase(schemaName); // Sanitized name for identifiers
  const delayImport = usePerHandlerDelay ? ", delay" : "";

  // Find GET single item handler to derive the zod schema name
  const getSingleHandler = handlers.find(
    (h) => h.method === "get" && h.pathParams && h.pathParams.length > 0
  );

  let zodSchemaName = null;
  if (getSingleHandler) {
    // Generate zod schema name from handler name: getPostsIdHandler -> getPostsIdResponse
    const handlerName = getSingleHandler.name.replace(/Handler$/, "");
    zodSchemaName = `${handlerName}Response`;
  }

  // Build imports in sorted order
  const importLines: string[] = [];

  if (zodSchemasPath && zodSchemaName) {
    importLines.push(`import { Collection } from "@msw/data";`);
  }

  importLines.push(`import { http, HttpResponse${delayImport} } from "msw";`);
  importLines.push(`import type { ${typeName} } from "${typesImportPath}";`);
  importLines.push(
    `import { default${typeName}, mapToQueryCondition } from "./config/${identifierName}";`
  );

  if (zodSchemasPath && zodSchemaName) {
    importLines.push(`import { ${zodSchemaName} } from "${zodSchemasPath}";`);
  }

  const allImports = importLines.join("\n");

  // Collection initialization code
  let collectionInit = "";
  if (zodSchemasPath && zodSchemaName) {
    const hasId = schema.properties?.id !== undefined;
    const idType = schema.properties?.id?.type;

    let idOverride = "";
    if (hasId) {
      const idValue =
        idType === "number" || idType === "integer" ? "i + 1" : "String(i + 1)";
      idOverride = `{ id: ${idValue} }, i`;
    } else {
      idOverride = "{}, i";
    }

    const createCall = `create${typeName}(${idOverride})`;
    collectionInit = `export const ${identifierName}Collection = new Collection({ schema: ${zodSchemaName} });\n${identifierName}Collection.createMany(5, (i) => ${createCall});`;
  }

  // Generate mock factories
  const mockFactory = generateMockFactory(schemaName);

  // Generate handlers
  const useCollection = !!zodSchemasPath;
  const handlerCodes = handlers.map((handler) =>
    generateHandlerCode(
      handler,
      baseUrl,
      usePerHandlerDelay,
      useCollection,
      identifierName
    )
  );

  const exportArray = `export const ${identifierName}Handlers = [\n  ${handlers
    .map((h) => h.name)
    .join(",\n  ")},\n];`;

  const parts = [allImports, mockFactory];
  if (collectionInit) parts.push(collectionInit);
  parts.push(...handlerCodes, exportArray);

  return parts.join("\n\n") + "\n";
}

export function generateMainHandlerFile(
  schemaNameMap: Map<string, string>, // Map of fileName -> identifierName
  globalDelay: boolean | number = true
): string {
  const imports = Array.from(schemaNameMap.entries())
    .map(
      ([fileName, identifierName]) =>
        `import { ${identifierName}Handlers } from "./${fileName}";`
    )
    .join("\n");

  let delayHandler = "";
  let handlersList = "";
  const identifierNames = Array.from(schemaNameMap.values());

  if (globalDelay !== false) {
    const delayValue = globalDelay === true ? "" : `${globalDelay}`;
    delayHandler = `import { delay, http } from "msw";

export const delayHandler = http.all("*", async () => {
  await delay(${delayValue});
});`;
    handlersList = `\nexport const handlers = [\n  delayHandler,\n  ${identifierNames
      .map((name) => `...${name}Handlers`)
      .join(",\n  ")},\n];\n`;
  } else {
    handlersList = `\nexport const handlers = [\n  ${identifierNames
      .map((name) => `...${name}Handlers`)
      .join(",\n  ")},\n];\n`;
  }

  return globalDelay !== false
    ? `${imports}\n${delayHandler}\n${handlersList}`
    : `${imports}\n${handlersList}`;
}
