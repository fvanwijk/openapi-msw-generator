import { toPascalCase } from "./string-utils.js";

function getDefaultValue(type: string): string {
  switch (type) {
    case "string":
      return '""';
    case "number":
    case "integer":
      return "0";
    case "boolean":
      return "false";
    case "array":
      return "[]";
    case "object":
      return "{}";
    default:
      return '""';
  }
}

export function generateMockFactory(
  schemaName: string,
  schema: any,
  allSchemas: Record<string, any>
): string {
  const typeName = toPascalCase(schemaName);
  const properties = schema.properties || {};
  const hasId = properties.id !== undefined;
  const idType = properties.id?.type;

  const propertyLines = Object.entries(properties)
    .map(([propName, propSchema]: [string, any]) => {
      const defaultValue = getDefaultValue(propSchema.type);
      return `  ${propName}: ${defaultValue},`;
    })
    .join("\n");

  const singleFactory = `export const create${typeName} = (overrides: Partial<${typeName}> = {}): ${typeName} => ({
${propertyLines}
  ...overrides,
});`;

  // Generate array factory
  let idIncrement = `{}`;
  if (hasId) {
    const idValue = idType === "string" ? "String(i + 1)" : "i + 1";
    idIncrement = `{ id: ${idValue} }`;
  }
  const arrayFactory = `\nexport const create${typeName}s = (length = 3): ${typeName}[] =>
  Array.from({ length }, (_, i) => create${typeName}(${idIncrement}));`;

  return singleFactory + "\n" + arrayFactory;
}
