import { generateImports, generateTypeParams, indent, joinLines } from './helpers.js';
import type { HandlerFileModel, HandlerModel } from '../model/types.js';
import { toCamelCase } from '../utils/string-utils.js';

export function generateHandler(handler: HandlerModel, collectionName?: string): string {
  const {
    name,
    method,
    mswPath,
    responseSchema,
    requestSchema,
    isArray,
    pathParams,
    statusCode,
    useCollection,
  } = handler;

  // Determine generic types
  const hasParams = pathParams.length > 0;
  const requestType = requestSchema || undefined;
  const responseType = responseSchema
    ? isArray
      ? `${responseSchema}[]`
      : responseSchema
    : undefined;

  const typeParams = generateTypeParams(pathParams, requestType, responseType);

  // Generate handler body
  let handlerBody: string;

  if (method === 'get') {
    if (useCollection && collectionName) {
      if (hasParams) {
        // GET by ID
        handlerBody = `const item = ${collectionName}.findFirst((q) => q.where(mapToQueryCondition(params)));
  if (!item) {
    return new HttpResponse(null, { status: 404 });
  }
  return HttpResponse.json(item);`;
      } else {
        // GET all
        handlerBody = `const items = ${collectionName}.findMany((q) => q.where({}));
  return HttpResponse.json(items);`;
      }
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else if (method === 'post') {
    if (useCollection && collectionName && requestSchema) {
      handlerBody = `const created = await ${collectionName}.create(mapToCollectionItem(body${
        hasParams ? ', params' : ''
      }));
  return HttpResponse.json(created, { status: ${statusCode} });`;
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else if (method === 'put' || method === 'patch') {
    if (useCollection && collectionName) {
      const assignmentLogic =
        method === 'put'
          ? `// eslint-disable-next-line @typescript-eslint/no-unused-vars
      item = updated;`
          : 'Object.assign(item, updated);';
      handlerBody = `const result = await ${collectionName}.update((q) => q.where(mapToQueryCondition(params)), {
    data(item) {
      const updated = mapToCollectionItem(body, params);
      ${assignmentLogic}
    },
  });
  if (!result) {
    return new HttpResponse(null, { status: 404 });
  }
  return HttpResponse.json(mapToCollectionItem(body, params));`;
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else if (method === 'delete') {
    if (useCollection && collectionName) {
      handlerBody = `const result = await ${collectionName}.delete((q) => q.where(mapToQueryCondition(params)));
  if (!result) {
    return new HttpResponse(null, { status: 404 });
  }
  return new HttpResponse(null, { status: 204 });`;
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else {
    handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
  }

  // Combine params and request into single destructure
  const needsRequest =
    (method === 'post' || method === 'put' || method === 'patch') && requestSchema;
  let handlerParams = '';
  if (hasParams && needsRequest) {
    handlerParams = '{ params, request }';
  } else if (hasParams) {
    handlerParams = '{ params }';
  } else if (needsRequest) {
    handlerParams = '{ request }';
  } else {
    handlerParams = ''; // No params - just empty
  }

  const bodyExtract = needsRequest ? '\n  const body = await request.json();' : '';

  return `export const ${name} = http.${method}${typeParams}(
  '${mswPath}',
  async (${handlerParams}) => {${bodyExtract}
${indent(handlerBody, 4)}
  }
);`;
}

export function generateHandlerFile(file: HandlerFileModel): string {
  const imports = generateImports(file.imports);
  const collectionName = file.collectionSchema
    ? `${toCamelCase(file.collectionSchema)}Collection`
    : undefined;

  // Generate collection creation and preseeding
  let collectionCode = '';
  if (file.collectionSchema && file.collectionSchemaModel) {
    const schemaName = `${toCamelCase(file.collectionSchema)}Schema`;
    const factoryName = `create${
      toCamelCase(file.collectionSchema).charAt(0).toUpperCase() +
      toCamelCase(file.collectionSchema).slice(1)
    }`;

    // Start with empty line, then collection creation and preseeding as one block
    collectionCode = `\nconst ${collectionName} = new Collection({ schema: ${schemaName} });`;

    // Check if schema has an id property
    const idProperty = file.collectionSchemaModel.properties?.['id'];
    let factoryCall = `${factoryName}({}, i)`;

    if (idProperty) {
      const idType = idProperty.type;
      if (idType === 'string') {
        factoryCall = `${factoryName}({ id: String(i + 1) }, i)`;
      } else if (idType === 'number' || idType === 'integer') {
        factoryCall = `${factoryName}({ id: i + 1 }, i)`;
      }
    }

    collectionCode += `\n${collectionName}.createMany(3, (i) => ${factoryCall});\n`;
  }

  const handlers = file.handlers
    .map((handler) => generateHandler(handler, collectionName))
    .join('\n\n');

  const handlerNames = file.handlers.map((h) => h.name).join(',\n  ');
  const exportArray = `\nexport const ${file.pathGroup.identifier}Handlers = [\n  ${handlerNames},\n];`;

  const parts = [imports];
  if (collectionCode) {
    parts.push(collectionCode);
  }
  parts.push(handlers, exportArray);

  return joinLines(...parts);
}
