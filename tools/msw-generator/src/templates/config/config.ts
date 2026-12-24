import fs from 'node:fs';

import * as ts from 'typescript';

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

  // Check if any property calls a factory with the index param (needs the i parameter)
  const usesIndexParam = properties.some((prop) => prop.type === 'ref');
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
  const functionName = getFactoryFunctionName(responseSchema.name);
  const typeNames =
    requestSchemas?.map((schema) => schema.tsType).join(' | ') || responseSchema.tsType;
  const isObject = responseSchema.type === 'object';
  if (isObject) {
    return `export function mapToCollectionItem<TBody extends Partial<${responseSchema.tsType}> = Partial<${responseSchema.tsType}>>(
  body: TBody,
  _params?: PathParams,
): ${responseSchema.tsType} {
  return ${functionName}(body);
  // Customize this function to merge path params into the collection item:
  // return ${functionName}({ ...body, id: params?.id });
}`;
  }

  return `export function mapToCollectionItem(
  body: ${typeNames},
  _params?: PathParams,
): ${responseSchema.tsType} {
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
  if (force) {
    // Regenerate all factories, ignore existing file
    if (file.schemas.length > 0) {
      const factories = file.schemas
        .map((schema) => generateFactory(schema))
        .toSorted()
        .join('\n\n');
      return `${imports}\n\n${factories}`;
    }
    return '';
  }

  // Not force: use TypeScript AST to remove all exported factories and collect them
  let factoriesContent = '';
  try {
    factoriesContent = fs.readFileSync(file.filePath, 'utf-8');
  } catch {
    factoriesContent = '';
  }

  const tsSource = ts.createSourceFile(
    file.filePath,
    factoriesContent,
    ts.ScriptTarget.Latest,
    true,
  );

  // Collect all exported factory function nodes and their code
  const existingFactoriesMap = new Map<string, string>();
  const removalSpans: Array<{ start: number; end: number }> = [];
  const declaredTypes = new Set<string>();
  tsSource.forEachChild((node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      const bindings = node.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        bindings.elements.forEach((element) => declaredTypes.add(element.name.text));
      }
    } else if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
      declaredTypes.add(node.name.text);
    } else if (
      ts.isFunctionDeclaration(node) &&
      node.modifiers?.some((m) => ts.isModifier(m) && m.kind === ts.SyntaxKind.ExportKeyword) &&
      node.name?.text.startsWith('create')
    ) {
      const schemaName = node.name.text.replace(/^create/, '');
      const start = node.getFullStart();
      const end = node.getEnd();
      existingFactoriesMap.set(schemaName, factoriesContent.slice(start, end).trimEnd());
      removalSpans.push({ end, start });
    }
  });

  // Remove all factory function code from the file content
  let cleanedContent = factoriesContent;
  // Remove from end to start to avoid messing up indices
  removalSpans
    .sort((a, b) => b.start - a.start)
    .forEach(({ start, end }) => {
      cleanedContent = cleanedContent.slice(0, start) + cleanedContent.slice(end);
    });

  // For each schema, use existing factory if present, else generate
  const factories = file.schemas
    .map((schema) => {
      const schemaPascal = toPascalCase(schema.name);
      return existingFactoriesMap.get(schemaPascal) || generateFactory(schema);
    })
    .toSorted()
    .join('\n\n');

  const missingImports = generateImports(
    file.imports
      .map((imp) => ({ ...imp, named: imp.named?.filter((name) => !declaredTypes.has(name)) }))
      .filter((imp) => imp.named?.length),
  );

  return [missingImports, cleanedContent.trim(), factories].filter(Boolean).join('\n\n').trim();
}
