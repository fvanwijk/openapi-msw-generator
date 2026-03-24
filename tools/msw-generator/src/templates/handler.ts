import {
  formatPropertyValue,
  generateImports,
  generateTypeParams,
  indent,
  joinLines,
} from './helpers.js';
import type { HandlerFileModel, HandlerModel } from '../model/types.js';
import {
  getCollectionName,
  getFactoryFunctionName,
  getSchemaVariableName,
  toPascalCase,
} from '../utils/string-utils.js';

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

  if (method === 'get') {
    if (useCollection && collectionName) {
      if (hasParams && !isArray) {
        // GET by ID (single item)
        usesParams = true;
        handlerBody = `const item = ${collectionName}.findFirst((q) => q.where(mapToQueryCondition(params)));
return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });`;
      } else if (isArray) {
        // GET collection (with or without filtering by params)
        if (hasParams) {
          usesParams = true;
          handlerBody = `const items = ${collectionName}.findMany((q) => q.where(mapToQueryCondition(params)));
return HttpResponse.json(items);`;
        } else {
          handlerBody = `const items = ${collectionName}.findMany((q) => q.where({}));
return HttpResponse.json(items);`;
        }
      } else {
        // GET all (no params, not array - shouldn't happen but fallback)
        handlerBody = `const items = ${collectionName}.findMany((q) => q.where({}));
return HttpResponse.json(items);`;
      }
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else if (method === 'post') {
    if (useCollection && collectionName && requestSchema) {
      if (hasParams) {
        usesParams = true;
      }
      handlerBody = `const created = await ${collectionName}.create(mapToCollectionItem(body${
        hasParams ? ', params' : ''
      }));
return HttpResponse.json(created, { status: ${statusCode} });`;
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else if (method === 'put' || method === 'patch') {
    if (useCollection && collectionName) {
      usesParams = true;
      handlerBody = `const result = await ${collectionName}.update((q) => q.where(mapToQueryCondition(params)), {
    data(item) {
      const updated = mapToCollectionItem(body, params);
      ${
        method === 'put'
          ? `Object.keys(item).forEach(key => delete item[key as keyof typeof item]);
      `
          : ''
      }Object.assign(item, updated);
    },
  });
  return result ? HttpResponse.json(result) : new HttpResponse(null, { status: 404 });`;
    } else {
      handlerBody = `return new HttpResponse(null, { status: ${statusCode} });`;
    }
  } else if (method === 'delete') {
    if (useCollection && collectionName) {
      if (hasParams) {
        usesParams = true;
        handlerBody = `const result = await ${collectionName}.delete((q) => q.where(mapToQueryCondition(params)));
  return result ? new HttpResponse(null, { status: 204 }) : new HttpResponse(null, { status: 404 });`;
      } else {
        handlerBody = `await ${collectionName}.deleteMany((q) => q.where({}));
return new HttpResponse(null, { status: 204 });`;
      }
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
  const schemaModel = file.collectionSchemaModel;
  if (file.collectionSchema && schemaModel) {
    const schemaName = getSchemaVariableName(file.collectionSchema);
    const factoryName = getFactoryFunctionName(file.collectionSchema);

    // Start with empty line, then collection creation and preseeding as one block
    collectionCode = `\nexport const ${collectionName} = new Collection({ schema: ${schemaName} });`;

    let factoryCall: string;

    if (schemaModel.type === 'object') {
      // Check if schema has an id property for object types
      const idProperty = schemaModel.properties?.['id'];
      factoryCall = `(i) => ${factoryName}({}, i)`;

      if (idProperty) {
        const idType = idProperty.type;
        if (idType === 'string') {
          factoryCall = `(i) => ${factoryName}({ id: String(i + 1) }, i)`;
        } else if (idType === 'number' || idType === 'integer') {
          factoryCall = `(i) => ${factoryName}({ id: i + 1 }, i)`;
        }
      }
    } else {
      factoryCall = `() => ${formatPropertyValue(
        schemaModel.name,
        schemaModel.type || 'string',
        schemaModel.format,
        {
          enum: schemaModel.enumValues,
        },
      )}`;
    }

    collectionCode += `\nawait ${collectionName}.createMany(3, ${factoryCall});\n`;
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
