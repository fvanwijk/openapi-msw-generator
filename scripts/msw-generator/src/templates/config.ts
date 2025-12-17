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
    return `${exportKeyword}function ${functionName}(): Blob {
  return new Blob();
}`;
  }

  if (schema.type === 'enum' && schema.enumValues && schema.enumValues.length > 0) {
    const firstValue =
      typeof schema.enumValues[0] === 'string' ? `'${schema.enumValues[0]}'` : schema.enumValues[0];
    return `${exportKeyword}function ${functionName}(overrides?: ${typeName}, _i?: number): ${typeName} {
  return overrides ?? ${firstValue};
}`;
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

  // Check if any property uses a $ref (needs the i parameter)
  const usesIndexParam = properties.some((prop) => prop.ref || (prop.isArray && prop.items));
  const indexParam = usesIndexParam ? 'i' : '_i';

  const propertyLines = sortedProperties.map((prop) => {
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
  return `export function mapToCollectionItem<
  TBody = Partial<${typeName}>,
  TParams extends Record<string, string> = Record<string, string>,
>(body: TBody, _params?: TParams): ${typeName} {
  return create${pascalName}(body as Partial<${typeName}>);
  // Customize this function to merge path params into the collection item:
  // return create${pascalName}({ ...body, id: params?.id });
}`;
}

export function generateConverter(
  schema: SchemaModel,
  pathParams: Array<{ name: string; type: string }>,
): string {
  if (pathParams.length === 0) return '';

  const conversions = pathParams.map((param) => {
    const converter =
      param.type === 'number' || param.type === 'integer'
        ? `Number(params.${param.name})`
        : `params.${param.name}`;
    return `    ${param.name}: ${converter},`;
  });

  return `export function mapToQueryCondition(params: { ${pathParams
    .map((p) => `${p.name}: string`)
    .join('; ')} }): Condition<${schema.tsType}> {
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
