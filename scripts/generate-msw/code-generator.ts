import type { Handler } from "./types.js";
import { toPascalCase } from "./string-utils.js";
import { generateMockFactory } from "./mock-factory.js";
import { generateHandlerCode } from "./handler-generator.js";

export function generateCombinedFile(
  schemaName: string,
  handlers: Handler[],
  baseUrl: string,
  schema: any,
  allSchemas: Record<string, any>,
  typesImportPath: string,
  usePerHandlerDelay: boolean = false
): string {
  const typeName = toPascalCase(schemaName);
  const typeImport = `import type { ${typeName} } from "${typesImportPath}";`;
  const delayImport = usePerHandlerDelay ? ", delay" : "";
  const imports = `import { http, HttpResponse${delayImport} } from "msw";`;

  // Generate mock factories
  const mockFactory = generateMockFactory(schemaName, schema, allSchemas);

  // Generate handlers
  const handlerCodes = handlers.map((handler) =>
    generateHandlerCode(handler, baseUrl, usePerHandlerDelay)
  );

  const exportArray = `\n\nexport const ${schemaName}Handlers = [\n  ${handlers
    .map((h) => h.name)
    .join(",\n  ")},\n];`;

  return `${typeImport}\n${imports}\n\n${mockFactory}\n\n${handlerCodes.join(
    "\n\n"
  )}${exportArray}\n`;
}

export function generateMainHandlerFile(
  schemaNames: string[],
  globalDelay: boolean | number = true
): string {
  const imports = schemaNames
    .map(
      (schemaName) => `import { ${schemaName}Handlers } from "./${schemaName}";`
    )
    .join("\n");

  let delayHandler = "";
  let handlersList = "";

  if (globalDelay !== false) {
    const delayValue = globalDelay === true ? "" : `${globalDelay}`;
    delayHandler = `import { delay, http } from "msw";

export const delayHandler = http.all("*", async () => {
  await delay(${delayValue});
});`;
    handlersList = `\nexport const handlers = [\n  delayHandler,\n  ${schemaNames
      .map((name) => `...${name}Handlers`)
      .join(",\n  ")},\n];\n`;
  } else {
    handlersList = `\nexport const handlers = [\n  ${schemaNames
      .map((name) => `...${name}Handlers`)
      .join(",\n  ")},\n];\n`;
  }

  return globalDelay !== false
    ? `${imports}\n${delayHandler}\n${handlersList}`
    : `${imports}\n${handlersList}`;
}
