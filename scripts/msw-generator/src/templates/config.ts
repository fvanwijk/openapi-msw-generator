import { formatPropertyValue, generateImports } from './helpers.js';
import type { ConfigFileModel, SchemaModel } from '../model/types.js';
import { toPascalCase } from '../utils/string-utils.js';

export function generateFactory(schema: SchemaModel, isInline: boolean = false): string {
  const functionName = `create${toPascalCase(schema.name)}`;
  const typeName = schema.tsType;
  const exportKeyword = 'export ';

  if (schema.type === 'primitive') {
    return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>): ${typeName} {
  return overrides as ${typeName} ?? '';
}`;
  }

  if (schema.type === 'binary') {
    return `${exportKeyword}function ${functionName}(overrides?: ${typeName}, _i?: number): ${typeName} {
  return overrides ?? new Blob();
}`;
  }

  // Do not generate factories for enums
  if (schema.type === 'enum') {
    return '';
  }

  if (schema.type === 'array') {
    return `${exportKeyword}function ${functionName}(count: number = 3): ${typeName}[] {
  return Array.from({ length: count }, (_, i) => ({} as ${typeName}));
}`;
  }

  // Object type
  if (!schema.properties) {
    return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>, _i?: number): ${typeName} {
  return overrides as ${typeName} ?? {};
}`;
  }

  const properties = Object.values(schema.properties);

  // Sort properties alphabetically
  const sortedProperties = [...properties].sort((a, b) => a.name.localeCompare(b.name));

  // Check if any property uses a $ref (needs the i parameter), but ignore refs that are enums
  const usesIndexParam = properties.some(
    (prop) =>
      (prop.ref && prop.type !== 'enum') || (prop.isArray && prop.items && !prop.itemsIsEnum),
  );
  const indexParam = usesIndexParam ? 'i' : '_i';

  const propertyLines = sortedProperties.map((prop) => {
    // If property is an array of enum, use first enum value directly
    // TODO: solve in a generic way (recursive in formatPropertyValue), because property could be an array of any type
    if (prop.isArray && prop.itemsIsEnum && prop.enum && prop.enum.length > 0) {
      const firstValue = prop.enum[0];
      return `    ${prop.name}: [${
        typeof firstValue === 'string' ? `'${firstValue}'` : String(firstValue)
      }],`;
    }
    const value = formatPropertyValue(prop.name, prop.type, prop.format, {
      enum: prop.enum,
      index: undefined,
      indexParam,
      isArray: prop.isArray,
      items: prop.items,
      itemsIsEnum: prop.itemsIsEnum,
      ref: prop.ref,
    });
    return `    ${prop.name}: ${value},`;
  });

  return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>, ${indexParam}?: number): ${typeName} {
  return {
${propertyLines.join('\n')}
    ...overrides,
  };
}`;
}

export function generateMapper(schema: SchemaModel): string {
  const pascalName = toPascalCase(schema.name);
  const typeName = schema.tsType;
  const isBinary = schema.type === 'binary';
  const bodyType = isBinary ? typeName : `Partial<${typeName}>`;
  return `export function mapToCollectionItem<TBody = ${bodyType}>(
  body: TBody,
  _params?: PathParams,
): ${typeName} {
  return create${pascalName}(body as ${bodyType});
  // Customize this function to merge path params into the collection item:
  // return create${pascalName}({ ...body, id: params?.id });
}`;
}

export function generateConverter(
  schema: SchemaModel,
  pathParams: Array<{ name: string; type: string }>,
): string {
  if (pathParams.length === 0) return '';

  // Filter params that exist as properties in the schema
  const schemaProperties = schema.properties ? Object.keys(schema.properties) : [];
  const matchingParams = pathParams.filter((param) => schemaProperties.includes(param.name));

  // If no params match, return an empty object
  if (matchingParams.length === 0) {
    return `export function mapToQueryCondition(_params: PathParams): Condition<${schema.tsType}> {
  return {};
}`;
  }

  const conversions = matchingParams.map((param) => {
    // Handle PathParams being string | string[] by converting array to string first
    const paramAccess = `params.${param.name}`;
    const stringValue = `(Array.isArray(${paramAccess}) ? ${paramAccess}[0] : ${paramAccess})`;
    const converter =
      param.type === 'number' || param.type === 'integer' ? `Number(${stringValue})` : stringValue;
    return `    ${param.name}: ${converter},`;
  });

  return `export function mapToQueryCondition(params: PathParams): Condition<${schema.tsType}> {
  return {
${conversions.join('\n')}
  };
}`;
}

export function generateConfigFile(
  file: ConfigFileModel,
  pathParams: Array<{ name: string; type: string }> = [],
): string {
  const imports = generateImports(file.imports);

  // Handle shared.ts specially - generate all shared schemas without mappers
  if (file.sharedSchemas && file.sharedSchemas.length > 0) {
    const factories = file.sharedSchemas.map((schema) => generateFactory(schema)).join('\n\n');
    return `${imports}\n\n${factories}`;
  }

  // Generate inline dependencies
  const inlineFunctions = file.inlineDependencies
    .map((dep) => generateFactory(dep, true))
    .join('\n\n');

  // Generate main factory
  const mainFactory = generateFactory(file.schema);

  // Generate mapper
  const mapper = generateMapper(file.schema);

  // Generate converter if needed
  const converter = pathParams.length > 0 ? generateConverter(file.schema, pathParams) : '';

  const parts = [imports];

  if (inlineFunctions) {
    parts.push(inlineFunctions);
  }

  parts.push(mainFactory, mapper);

  if (converter) {
    parts.push(converter);
  }

  return parts.join('\n\n');
}
