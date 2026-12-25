import { generateImports, generateTypeParams, indent, joinLines } from './helpers.js';
import type { HandlerFileModel, HandlerModel } from '../model/types.js';
import {
  getCollectionName,
  getSchemaVariableName,
  getSeedFunctionName,
  toPascalCase,
} from '../utils/string-utils.js';

export function generateHandler(
  handler: HandlerModel,
  collectionName?: string,
  collectionSchema?: string,
): string {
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
  const requestType = requestSchema ? toPascalCase(requestSchema) : undefined;
  const responseType = responseSchema
    ? isArray
      ? `${toPascalCase(responseSchema)}[]`
      : toPascalCase(responseSchema)
    : undefined;

  const typeParams = generateTypeParams(pathParams, requestType, responseType);

  // Generate handler body
  let handlerBody: string;
  let usesParams = false; // Track if params are actually used

  const emptyResponse = `return new HttpResponse(null, { status: ${statusCode} });`;
  const condition = hasParams ? 'mapToQueryCondition(params)' : '{}';
  const mapperParams = hasParams ? ', params' : '';
  // The collection can hold another type than this endpoint responds with
  const json = (value: string, options = '') =>
    `HttpResponse.json(${value}${
      collectionSchema && responseSchema !== collectionSchema
        ? ` as unknown as ${responseType}`
        : ''
    }${options})`;

  if (!useCollection || !collectionName) {
    handlerBody = emptyResponse;
  } else if (method === 'post') {
    if (requestSchema) {
      usesParams = hasParams;
      const create = `await ${collectionName}.create(mapToCollectionItem(body${mapperParams}));`;
      handlerBody = responseSchema
        ? `const created = ${create}
return ${json('created', `, { status: ${statusCode} }`)};`
        : `${create}
${emptyResponse}`;
    } else {
      handlerBody = emptyResponse;
    }
  } else if ((method === 'put' || method === 'patch') && requestSchema) {
    usesParams = hasParams;
    const apply =
      method === 'patch'
        ? `Object.assign(item, mapToCollectionItem({ ...item, ...body }${mapperParams}));`
        : `const updated = mapToCollectionItem(body${mapperParams});${
            hasParams
              ? `
      // Keep the values that identify the item
      const keys = Object.keys(${condition}).map((key) => [key, item[key as keyof typeof item]]);`
              : ''
          }
      Object.keys(item).forEach((key) => delete item[key as keyof typeof item]);
      Object.assign(item, updated${hasParams ? ', Object.fromEntries(keys)' : ''});`;
    handlerBody = `const result = await ${collectionName}.update((q) => q.where(${condition}), {
    data(item) {
      ${apply}
    },
  });
  return result ? ${responseSchema ? json('result') : `new HttpResponse(null, { status: ${statusCode} })`} : new HttpResponse(null, { status: 404 });`;
  } else if (method === 'delete') {
    usesParams = hasParams;
    // A path ending in a param is a single item, other paths are (sub)collections
    if (hasParams && /\/:\w+$/.test(mswPath)) {
      handlerBody = `const result = await ${collectionName}.delete((q) => q.where(${condition}));
  return result ? new HttpResponse(null, { status: 204 }) : new HttpResponse(null, { status: 404 });`;
    } else {
      handlerBody = `await ${collectionName}.deleteMany((q) => q.where(${condition}));
return new HttpResponse(null, { status: 204 });`;
    }
  } else if (responseSchema) {
    // GET, and PUT or PATCH without a request body
    usesParams = hasParams;
    if (hasParams && !isArray) {
      handlerBody = `const item = ${collectionName}.findFirst((q) => q.where(${condition}));
return item ? ${json('item')} : new HttpResponse(null, { status: 404 });`;
    } else {
      handlerBody = `const items = ${collectionName}.findMany((q) => q.where(${condition}));
return ${json('items')};`;
    }
  } else {
    handlerBody = emptyResponse;
  }

  // Combine params and request into single destructure
  const needsRequest =
    useCollection &&
    !!collectionName &&
    (method === 'post' || method === 'put' || method === 'patch') &&
    requestSchema;
  let handlerParams = '';
  if (usesParams && needsRequest) {
    handlerParams = '{ params, request }';
  } else if (usesParams) {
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
    ? getCollectionName(file.collectionSchema)
    : undefined;

  // Generate collection creation and preseeding
  let collectionCode = '';
  if (file.collectionSchema && file.collectionSchemaModel) {
    const schemaName = getSchemaVariableName(file.collectionSchema);
    const seedName = getSeedFunctionName(file.collectionSchema);

    // Start with empty line, then collection creation and preseeding as one block
    collectionCode = `\nexport const ${collectionName} = new Collection({ schema: ${schemaName} });`;
    collectionCode += `\nawait ${collectionName}.createMany(3, ${seedName});\n`;
  }

  const handlers = file.handlers
    .map((handler) => generateHandler(handler, collectionName, file.collectionSchema))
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
