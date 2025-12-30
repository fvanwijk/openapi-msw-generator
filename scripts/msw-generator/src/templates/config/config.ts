import fs from 'node:fs';

import type { ConfigFileModel, FactoriesFileModel, SchemaModel } from '../../model/types.js';
import { getFactoryFunctionName, toPascalCase } from '../../utils/string-utils.js';
import { formatPropertyValue, generateImports } from '../helpers.js';

export function generateFactory(schema: SchemaModel): string {
  // Only generate factories for object and array types
  // Other types will have their mock value generated inline
  if (schema.type !== 'object' && schema.type !== 'array') {
    return '';
  }

  const functionName = getFactoryFunctionName(schema.name);
  const typeName = schema.tsType;
  const exportKeyword = 'export ';

  if (schema.type === 'array') {
    return `${exportKeyword}function ${functionName}(count: number = 3): ${typeName}[] {
  return Array.from({ length: count }, (_, i) => ({} as ${typeName}));
}`;
  }

  // Should not happen in practice
  if (!schema.properties) {
    return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>, _i?: number): ${typeName} {
  return overrides as ${typeName} ?? {};
}`;
  }

  const properties = Object.values(schema.properties);

  // Sort properties alphabetically
  const sortedProperties = [...properties].sort((a, b) => a.name.localeCompare(b.name));

  // Check if any property uses a $ref (needs the i parameter)
  const usesIndexParam = properties.some((prop) => prop.ref || prop.isArray);
  const indexParam = usesIndexParam ? 'i' : '_i';

  const propertyLines = sortedProperties.map((prop) => {
    const value = formatPropertyValue(prop.name, prop.type, prop.format, {
      enum: prop.enum,
      index: undefined,
      indexParam,
      ref: prop.ref,
    });
    return `    ${prop.name}: ${prop.isArray ? `[${value}]` : value},`;
  });

  return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>, ${indexParam}?: number): ${typeName} {
  return {
${propertyLines.join('\n')}
    ...overrides,
  };
}`;
}

export function generateMapper(
  responseSchema: SchemaModel,
  requestSchemas?: SchemaModel[],
): string {
  const pascalName = toPascalCase(responseSchema.name);
  const typeNames =
    requestSchemas?.map((schema) => schema.tsType).join(' | ') || responseSchema.tsType;
  const isObject = responseSchema.type === 'object';
  if (isObject) {
    return `export function mapToCollectionItem<TBody extends Partial<${typeNames}> = Partial<${typeNames}>>(
  body: TBody,
  _params?: PathParams,
): ${typeNames} {
  return create${pascalName}(body);
  // Customize this function to merge path params into the collection item:
  // return create${pascalName}({ ...body, id: params?.id });
}`;
  }

  return `export function mapToCollectionItem<TBody extends ${typeNames} = ${typeNames}>(
  body: TBody,
  _params?: PathParams,
): ${typeNames} {
  return body;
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

  // Generate mapper
  const mapper = generateMapper(file.schema, file.requestSchemas);

  // Generate converter if needed
  const converter = pathParams.length > 0 ? generateConverter(file.schema, pathParams) : '';

  const parts = [imports];

  parts.push(mapper);

  if (converter) {
    parts.push(converter);
  }

  return parts.join('\n\n');
}

export function generateFactoriesFile(file: FactoriesFileModel, force: boolean): string {
  const imports = generateImports(file.imports);

  // Read existing factories from factories.ts
  // Use a robust regex to match all exported factory functions and map them by schema name, storing the full function code
  const existingFactories = new Map<string, string>();
  try {
    const factoriesContent = fs.readFileSync(file.filePath, 'utf-8');
    // matches from export function ... to the next closing brace at line start
    const exportRegex = /export function (create(\w+))\([^]*?^\}/gm;
    let match;
    while ((match = exportRegex.exec(factoriesContent)) !== null) {
      // match[2] is the schema name in PascalCase, match[0] is the full function code
      existingFactories.set(match[2], match[0].trimEnd());
    }
  } catch {
    // If file doesn't exist, treat as no factories
  }

  if (file.schemas.length > 0) {
    const result = file.schemas.reduce(
      (acc, schema) => {
        const schemaPascal = toPascalCase(schema.name);
        if (existingFactories.has(schemaPascal) && !force) {
          acc.replaced++;
          acc.factories.push(existingFactories.get(schemaPascal)!);
        } else {
          acc.generated++;
          acc.factories.push(generateFactory(schema));
        }
        return acc;
      },
      { factories: [] as string[], generated: 0, replaced: 0 },
    );
    const factories = result.factories.toSorted().join('\n\n');
    console.log(
      `  Reused ${result.replaced} existing factory function(s). Generated ${result.generated} new factory function(s).`,
    );
    return `${imports}\n\n${factories}`;
  }

  return '';
}
