import fs from 'node:fs';

import * as ts from 'typescript';

import type {
  ConfigFileModel,
  FactoriesFileModel,
  Import,
  PropertyModel,
  SchemaModel,
} from '../../model/types.js';
import type { PathParam } from '../../parser/types.js';
import {
  getCollectionItemTypeName,
  getFactoryFunctionName,
  getSeedFileName,
  getSeedFunctionName,
  toCamelCase,
} from '../../utils/string-utils.js';
import { formatPropertyValue, generateImports } from '../helpers.js';
import { generateSchemaExport } from '../schema.js';

function getEntityType(schema: SchemaModel): string {
  return schema.nullable ? `NonNullable<${schema.tsType}>` : schema.tsType;
}

export function generateFactory(schema: SchemaModel): string {
  // Only generate factories for object and array types
  // Other types will have their mock value generated inline
  if (schema.type !== 'object' && schema.type !== 'array') {
    return '';
  }

  const functionName = getFactoryFunctionName(schema.name);
  const typeName = schema.tsType;
  const returnType = getEntityType(schema);
  const exportKeyword = 'export ';

  if (schema.type === 'array') {
    return `${exportKeyword}function ${functionName}(count: number = 3): ${typeName}[] {
  return Array.from({ length: count }, (_, i) => ({} as ${typeName}));
}`;
  }

  // Should not happen in practice
  if (!schema.properties) {
    return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>, _i?: number): ${returnType} {
  return overrides as ${returnType} ?? {};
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

  return `${exportKeyword}function ${functionName}(overrides?: Partial<${typeName}>, ${indexParam}?: number): ${returnType} {
  return {
${propertyLines.join('\n')}
    ...overrides,
  };
}`;
}

interface PathKey {
  param: PathParam;
  property: PropertyModel;
}

// Finds the property that each path param refers to, e.g. the {id} in /posts/{id}/comments is postId
function getPathKeys(schema: SchemaModel, pathParams: PathParam[]): PathKey[] {
  return pathParams.flatMap((param) => {
    const { name, parentSegment } = param;
    let candidates = [name, 'id'];
    if (parentSegment) {
      const parent = toCamelCase(parentSegment.replace(/ies$/, 'y').replace(/s$/, ''));
      candidates = [...(name === 'id' ? [] : [name]), `${parent}Id`];
    }
    const property = candidates
      .map((candidate) => schema.properties?.[candidate])
      .find((candidate) => candidate && !candidate.isArray);

    return property ? [{ param, property }] : [];
  });
}

function isNumber({ type }: PropertyModel): boolean {
  return type === 'number' || type === 'integer';
}

function generateKeyFromParams({ param, property }: PathKey, params = 'params'): string {
  const value = `${isNumber(property) ? 'Number' : 'String'}(params.${param.name})`;
  return `...(${params}.${param.name} !== undefined && { ${property.name}: ${value} }),`;
}

export function generateMapper(
  responseSchema: SchemaModel,
  requestSchemas?: SchemaModel[],
  pathParams: PathParam[] = [],
): string {
  const functionName = getFactoryFunctionName(responseSchema.name);
  const itemType = getCollectionItemTypeName(responseSchema.name);
  const typeNames =
    requestSchemas?.map((schema) => schema.tsType).join(' | ') || responseSchema.tsType;
  const isObject = responseSchema.type === 'object';
  if (isObject) {
    const bodyType = `Partial<${itemType}>${responseSchema.nullable ? ' | null' : ''}`;
    const signature = `export function mapToCollectionItem<TBody extends ${bodyType} = Partial<${itemType}>>(`;
    const parentKeys = getPathKeys(responseSchema, pathParams).filter(
      (key) => key.param.parentSegment,
    );

    if (parentKeys.length) {
      return `${signature}
  body: TBody,
  params?: PathParams,
): ${itemType} {
  return ${functionName}({
    ...body,
${parentKeys.map((key) => `    ${generateKeyFromParams(key, 'params?')}`).join('\n')}
  });
}`;
    }

    return `${signature}
  body: TBody,
  _params?: PathParams,
): ${itemType} {
  return ${functionName}(body);
  // Customize this function to merge path params into the collection item:
  // return ${functionName}({ ...body, id: params?.id });
}`;
  }

  return `export function mapToCollectionItem(
  body: ${typeNames},
  _params?: PathParams,
): ${itemType} {
  return body;
}`;
}

export function generateSeed(schema: SchemaModel, pathParams: PathParam[] = []): string {
  const signature = (param: string) =>
    `export function ${getSeedFunctionName(schema.name)}(${param}: number): ${getCollectionItemTypeName(schema.name)}`;

  if (schema.type !== 'object') {
    const value = formatPropertyValue(schema.name, schema.type || 'string', schema.format, {
      enum: schema.enumValues,
    });
    return `${signature('_i')} {
  return ${value};
}`;
  }

  const idType = schema.properties?.['id']?.type;
  const overrides = [];
  if (idType === 'string') {
    overrides.push('id: String(i + 1)');
  } else if (idType === 'number' || idType === 'integer') {
    overrides.push('id: i + 1');
  }
  // Seed nested resources under the first parent, so that /posts/1/comments has data
  for (const { param, property } of getPathKeys(schema, pathParams)) {
    if (param.parentSegment && (property.type === 'string' || isNumber(property))) {
      overrides.push(`${property.name}: ${isNumber(property) ? '1' : "'1'"}`);
    }
  }

  return `${signature('i')} {
  return ${getFactoryFunctionName(schema.name)}(${overrides.length ? `{ ${overrides.join(', ')} }` : '{}'}, i);
}`;
}

export function generateConverter(schema: SchemaModel, pathParams: PathParam[]): string {
  if (pathParams.length === 0) return '';

  const itemType = getCollectionItemTypeName(schema.name);
  const keys = getPathKeys(schema, pathParams);

  // If no params match, return an empty object
  if (keys.length === 0) {
    return `export function mapToQueryCondition(_params: PathParams): Condition<${itemType}> {
  return {};
}`;
  }

  return `export function mapToQueryCondition(params: PathParams): Condition<${itemType}> {
  return {
${keys.map((key) => `    ${generateKeyFromParams(key)}`).join('\n')}
  };
}`;
}

// Only import what the body uses
function withImports(imports: Import[], body: string): string {
  const used = generateMissingImports(imports, new Set(), (name) =>
    new RegExp(`\\b${name}\\b`).test(body),
  );

  return [used, body].filter(Boolean).join('\n\n');
}

export function getConfigImports(file: ConfigFileModel): Import[] {
  return [
    ...file.imports,
    {
      from: `./${getSeedFileName(file.fileName)}`,
      isType: true,
      named: [getCollectionItemTypeName(file.schema.name)],
    },
  ];
}

/**
 * What the collection holds and how it is seeded. This file must not import the collection,
 * because the collection is created from it.
 */
export function generateSeedFile(file: ConfigFileModel, pathParams: PathParam[] = []): string {
  const itemType = `// The type of the items in the collection. Extend it to store private fields:
// export type ${getCollectionItemTypeName(file.schema.name)} = ${getEntityType(file.schema)} & { ownerId: string };
export type ${getCollectionItemTypeName(file.schema.name)} = ${getEntityType(file.schema)};`;

  const parts = [
    itemType,
    generateSchemaExport(file.schema.name),
    generateSeed(file.schema, pathParams),
  ];

  return withImports(file.imports, parts.join('\n\n'));
}

export function generateConfigFile(file: ConfigFileModel, pathParams: PathParam[] = []): string {
  // Generate mapper
  const mapper = generateMapper(file.schema, file.requestSchemas, pathParams);

  // Generate converter if needed
  const converter = pathParams.length > 0 ? generateConverter(file.schema, pathParams) : '';

  return withImports(getConfigImports(file), [mapper, converter].filter(Boolean).join('\n\n'));
}

function parseSource(content: string): ts.SourceFile {
  return ts.createSourceFile('source.ts', content, ts.ScriptTarget.Latest, true);
}

function getStatementNames(node: ts.Node): string[] {
  if (ts.isImportDeclaration(node)) {
    const { name, namedBindings } = node.importClause ?? {};
    const bindings = !namedBindings
      ? []
      : ts.isNamedImports(namedBindings)
        ? namedBindings.elements.map((element) => element.name.text)
        : [namedBindings.name.text];
    return name ? [name.text, ...bindings] : bindings;
  }
  if (ts.isVariableStatement(node)) {
    return node.declarationList.declarations.flatMap((declaration) =>
      ts.isIdentifier(declaration.name) ? [declaration.name.text] : [],
    );
  }
  if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
    return node.exportClause.elements.map((element) => element.name.text);
  }
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isClassDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isTypeAliasDeclaration(node) ||
    ts.isEnumDeclaration(node)
  ) {
    return node.name ? [node.name.text] : [];
  }
  return [];
}

function generateMissingImports(
  imports: Import[],
  declaredNames: Set<string>,
  isNeeded: (name: string) => boolean = () => true,
): string {
  return generateImports(
    imports
      .map((imp) => ({
        ...imp,
        named: imp.named?.filter((name) => !declaredNames.has(name) && isNeeded(name)),
      }))
      .filter((imp) => imp.named?.length),
  );
}

function getIdentifiers(nodes: readonly ts.Node[]): Set<string> {
  const names = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) names.add(node.text);
    ts.forEachChild(node, visit);
  };
  nodes.forEach(visit);
  return names;
}

function filterImport(node: ts.ImportDeclaration, isWanted: (name: string) => boolean): string {
  const { name, namedBindings, isTypeOnly } = node.importClause!;
  let typeOnly = isTypeOnly;
  let bindings = '';

  if (namedBindings && ts.isNamedImports(namedBindings)) {
    const elements = namedBindings.elements.filter((element) => isWanted(element.name.text));
    const allTypes = elements.every((element) => element.isTypeOnly);
    typeOnly ||= allTypes;
    const specifiers = elements.map((element) =>
      allTypes ? element.getText().replace(/^type\s+/, '') : element.getText(),
    );
    if (specifiers.length) bindings = `{ ${specifiers.join(', ')} }`;
  } else if (namedBindings && isWanted(namedBindings.name.text)) {
    bindings = namedBindings.getText();
  }

  const clause = [name && isWanted(name.text) ? name.text : '', bindings].filter(Boolean).join(', ');
  if (!clause) return '';

  return `import ${typeOnly ? 'type ' : ''}${clause} from ${node.moduleSpecifier.getText()};`;
}

function isExported(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    !!ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
  );
}

/**
 * Moves the named declarations, with the imports and private helpers only they use, out of the
 * source into a new file. What stays behind imports them when it still uses them.
 * `borrowed` lists what the new file has to import from the source.
 * Returns undefined when the source has none of the declarations.
 */
export function moveDeclarations(
  source: string,
  names: string[],
  from: { source: string; target: string },
): { borrowed: string[]; kept: string; moved: string } | undefined {
  const { statements } = parseSource(source);
  const declarations = statements.filter((node) => !ts.isImportDeclaration(node));
  const moved = declarations.filter((node) =>
    getStatementNames(node).some((name) => names.includes(name)),
  );
  if (!moved.length) return undefined;

  // `moved` grows while iterating, so that helpers of helpers are found too
  for (const node of moved) {
    const used = getIdentifiers([node]);
    for (const helper of declarations) {
      if (moved.includes(helper) || isExported(helper)) continue;
      const usedElsewhere = getIdentifiers(
        declarations.filter((other) => other !== helper && !moved.includes(other)),
      );
      if (getStatementNames(helper).some((name) => used.has(name) && !usedElsewhere.has(name))) {
        moved.push(helper);
      }
    }
  }
  moved.sort((a, b) => a.pos - b.pos);

  const rest = declarations.filter((node) => !moved.includes(node));
  const usedByMoved = getIdentifiers(moved);
  const usedByRest = getIdentifiers(rest);
  const onlyMovedUses = (name: string) => usedByMoved.has(name) && !usedByRest.has(name);
  const borrowed = rest.flatMap(getStatementNames).filter((name) => usedByMoved.has(name));

  // Edit from the end, so that the positions stay valid
  let kept = source;
  const replace = (start: number, end: number, text: string) => {
    kept = kept.slice(0, start) + text + kept.slice(end);
  };
  for (const node of [...statements].reverse()) {
    if (moved.includes(node)) {
      replace(node.getFullStart(), node.getEnd(), '');
    } else if (ts.isImportDeclaration(node) && getStatementNames(node).some(onlyMovedUses)) {
      replace(
        node.getStart(),
        node.getEnd(),
        filterImport(node, (name) => !onlyMovedUses(name)),
      );
    }
  }

  const stillUsed = moved.flatMap((node) =>
    getStatementNames(node)
      .filter((name) => usedByRest.has(name))
      .map((name) => ({ isType: ts.isTypeAliasDeclaration(node), name })),
  );
  if (stillUsed.length) {
    const allTypes = stillUsed.every(({ isType }) => isType);
    const specifiers = stillUsed.map(({ isType, name }) =>
      isType && !allTypes ? `type ${name}` : name,
    );
    kept = `import ${allTypes ? 'type ' : ''}{ ${specifiers.join(', ')} } from '${from.target}';\n${kept}`;
  }

  const imports = statements
    .filter(ts.isImportDeclaration)
    .filter((node) => getStatementNames(node).some((name) => usedByMoved.has(name)))
    .map((node) => filterImport(node, (name) => usedByMoved.has(name)));
  if (borrowed.length) {
    imports.push(`import { ${borrowed.join(', ')} } from '${from.source}';`);
  }
  const code = moved
    .map((node) => source.slice(node.getFullStart(), node.getEnd()).trim())
    .join('\n\n');

  return {
    borrowed,
    kept: `${kept.trim()}\n`,
    moved: `${[imports.join('\n'), code].filter(Boolean).join('\n\n')}\n`,
  };
}

/**
 * Appends the declarations of the generated content that the existing content does not have yet.
 * Returns undefined when nothing is missing.
 */
export function addMissingDeclarations(
  existing: string,
  generated: string,
  imports: Import[],
): string | undefined {
  const declaredNames = new Set(parseSource(existing).statements.flatMap(getStatementNames));
  const additions = parseSource(generated)
    .statements.filter(
      (node) =>
        !ts.isImportDeclaration(node) &&
        getStatementNames(node).some((name) => !declaredNames.has(name)),
    )
    .map((node) => generated.slice(node.getFullStart(), node.getEnd()).trim())
    .join('\n\n');

  if (!additions) return undefined;

  const missingImports = generateMissingImports(imports, declaredNames, (name) =>
    new RegExp(`\\b${name}\\b`).test(additions),
  );

  return `${[missingImports, existing.trim(), additions].filter(Boolean).join('\n\n')}\n`;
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

  // Not force: use TypeScript AST to remove the factories of the schemas and collect them
  let factoriesContent = '';
  try {
    factoriesContent = fs.readFileSync(file.filePath, 'utf-8');
  } catch {
    factoriesContent = '';
  }

  const tsSource = parseSource(factoriesContent);

  // Collect the existing factory function nodes and their code. Other code stays where it is.
  const factoryNames = new Set(file.schemas.map((s) => getFactoryFunctionName(s.name)));
  const existingFactoriesMap = new Map<string, string>();
  const removalSpans: Array<{ start: number; end: number }> = [];
  tsSource.forEachChild((node: ts.Node) => {
    if (
      ts.isFunctionDeclaration(node) &&
      node.modifiers?.some((m) => ts.isModifier(m) && m.kind === ts.SyntaxKind.ExportKeyword) &&
      node.name &&
      factoryNames.has(node.name.text)
    ) {
      const start = node.getFullStart();
      const end = node.getEnd();
      existingFactoriesMap.set(node.name.text, factoriesContent.slice(start, end).trim());
      removalSpans.push({ end, start });
    }
  });

  // Remove the collected factory function code from the file content
  let cleanedContent = factoriesContent;
  // Remove from end to start to avoid messing up indices
  removalSpans
    .sort((a, b) => b.start - a.start)
    .forEach(({ start, end }) => {
      cleanedContent = cleanedContent.slice(0, start) + cleanedContent.slice(end);
    });

  // For each schema, use existing factory if present, else generate
  const factories = file.schemas
    .map(
      (schema) =>
        existingFactoriesMap.get(getFactoryFunctionName(schema.name)) || generateFactory(schema),
    )
    .toSorted()
    .join('\n\n');

  const missingImports = generateMissingImports(
    file.imports,
    new Set(tsSource.statements.flatMap(getStatementNames)),
  );

  return [missingImports, cleanedContent.trim(), factories].filter(Boolean).join('\n\n').trim();
}
