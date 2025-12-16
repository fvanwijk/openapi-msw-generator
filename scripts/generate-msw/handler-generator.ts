import { toPascalCase } from './string-utils.js';
import type { Handler } from './types.js';

function getHttpMethod(method: string): string {
  const methodMap: Record<string, string> = {
    delete: 'delete',
    get: 'get',
    patch: 'patch',
    post: 'post',
    put: 'put',
  };
  return methodMap[method.toLowerCase()] || 'get';
}

export function generateHandlerCode(
  handler: Handler,
  baseUrl: string,
  usePerHandlerDelay: boolean = false,
  useCollection: boolean = false,
  schemaName?: string,
): string {
  const httpMethod = getHttpMethod(handler.method);
  // Convert OpenAPI path params {id} to MSW format :id
  const mswPath = handler.path.replace(/\{([^}]+)\}/g, ':$1');
  const fullUrl = `${baseUrl}${mswPath}`;
  const hasParams = handler.pathParams && handler.pathParams.length > 0;
  const collectionName = schemaName ? `${schemaName}Collection` : null;

  let handlerBody = '';
  let genericArgs = '';
  const delayLine = usePerHandlerDelay ? '\n  await delay();' : '';

  // Generate TypeScript type for path params
  let pathParamsType = 'never';
  if (hasParams && handler.pathParams) {
    const paramTypes = handler.pathParams.map((param) => `${param.name}: string`).join('; ');
    pathParamsType = `{ ${paramTypes} }`;
  }

  // Parse status code to determine response type
  const statusCode = parseInt(handler.statusCode, 10);
  const isNoContent = statusCode === 204 || statusCode === 205;

  if (!handler.responseSchema) {
    // No schema, return appropriate response based on status code
    const requestTypeName = handler.requestSchema ? toPascalCase(handler.requestSchema) : 'never';
    genericArgs = hasParams
      ? `<${pathParamsType}, ${requestTypeName}>`
      : `<never, ${requestTypeName}>`;
    if (handler.method === 'delete' && useCollection && collectionName && hasParams) {
      // DELETE with collection
      const lines = [
        delayLine && 'await delay();',
        `await ${collectionName}.delete(q => q.where(mapToQueryCondition(params)));`,
        `return new HttpResponse(null, { status: ${statusCode} });`,
      ].filter(Boolean);
      handlerBody = lines.join('\n');
    } else if (
      (handler.method === 'put' || handler.method === 'patch') &&
      useCollection &&
      collectionName &&
      hasParams
    ) {
      // PUT/PATCH with collection but no response schema
      const factoryName = schemaName ? `create${toPascalCase(schemaName)}` : 'body';
      const updateLogic =
        handler.method === 'patch'
          ? '    Object.assign(item, body);'
          : schemaName
          ? `    // eslint-disable-next-line @typescript-eslint/no-unused-vars\n    item = ${factoryName}(body);`
          : '    return body;';
      const lines = [
        'const body = await request.json();',
        delayLine && 'await delay();',
        `await ${collectionName}.update(q => q.where(mapToQueryCondition(params)), {`,
        '  data(item) {',
        updateLogic,
        '  },',
        '});',
        `return new HttpResponse(null, { status: ${statusCode} });`,
      ].filter(Boolean);
      handlerBody = lines.join('\n');
    } else if (handler.method === 'post' && useCollection && collectionName) {
      // POST with collection but no response schema (201 Created)
      const paramsArg = hasParams ? ', params' : '';
      const lines = [
        'const body = await request.json();',
        delayLine && 'await delay();',
        `await ${collectionName}.create(mapToCollectionItem(body${paramsArg}));`,
        statusCode === 201
          ? `return new HttpResponse(null, { status: 201 });`
          : `return HttpResponse.json(created);`,
      ].filter(Boolean);
      handlerBody = lines.join('\n');
    } else if (isNoContent) {
      const lines = [
        delayLine && 'await delay();',
        `return new HttpResponse(null, { status: ${statusCode} });`,
      ].filter(Boolean);
      handlerBody = lines.join('\n');
    } else {
      const lines = [delayLine && 'await delay();', 'return HttpResponse.json({});'].filter(
        Boolean,
      );
      handlerBody = lines.join('\n');
    }
  } else {
    const typeName = toPascalCase(handler.responseSchema);

    if (handler.method === 'get' && !hasParams && handler.isArray) {
      // GET all items (array)
      genericArgs = `<never, never, ${typeName}[]>`;
      if (useCollection && collectionName) {
        const lines = [
          delayLine && 'await delay();',
          `return HttpResponse.json(${collectionName}.all());`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else {
        const lines = [
          delayLine && 'await delay();',
          `return HttpResponse.json(create${typeName}s());`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      }
    } else if (handler.method === 'get' && hasParams && handler.isArray) {
      // GET filtered items (array with path params)
      genericArgs = `<${pathParamsType}, never, ${typeName}[]>`;

      if (useCollection && collectionName) {
        const lines = [
          delayLine && 'await delay();',
          `const items = await ${collectionName}.findMany(q => q.where(mapToQueryCondition(params)));`,
          'return HttpResponse.json(items);',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else {
        const lines = [
          delayLine && 'await delay();',
          `return HttpResponse.json([create${typeName}(params)]);`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      }
    } else if (handler.method === 'get' && hasParams) {
      // GET single item
      genericArgs = `<${pathParamsType}, never, ${typeName}>`;

      if (useCollection && collectionName) {
        const lines = [
          delayLine && 'await delay();',
          `const item = await ${collectionName}.findFirst(q => q.where(mapToQueryCondition(params)));`,
          'return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else {
        const lines = [
          delayLine && 'await delay();',
          `return HttpResponse.json(create${typeName}(params));`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      }
    } else if (handler.method === 'post') {
      // POST create item
      const requestTypeName = handler.requestSchema
        ? toPascalCase(handler.requestSchema)
        : typeName;
      genericArgs = `<${pathParamsType}, ${requestTypeName}, ${typeName}>`;
      if (useCollection && collectionName) {
        const paramsArg = hasParams ? ', params' : '';
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `const created = await ${collectionName}.create(mapToCollectionItem(body${paramsArg}));`,
          'return HttpResponse.json(created);',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else if (handler.requestSchema === handler.responseSchema) {
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `return HttpResponse.json(create${typeName}(body));`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else {
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `return HttpResponse.json(create${typeName}(body));`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      }
    } else if (handler.method === 'put' || handler.method === 'patch') {
      // PUT/PATCH update item
      const requestTypeName = handler.requestSchema
        ? toPascalCase(handler.requestSchema)
        : typeName;
      const requestType =
        handler.method === 'patch' ? `Partial<${requestTypeName}>` : requestTypeName;
      genericArgs = `<${pathParamsType}, ${requestType}, ${typeName}>`;

      if (useCollection && collectionName) {
        const paramsArg = hasParams ? ', params' : '';
        const updateLogic =
          handler.method === 'patch'
            ? '    Object.assign(item, body);'
            : `    // eslint-disable-next-line @typescript-eslint/no-unused-vars\n    item = mapToCollectionItem(body${paramsArg});`;
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `const updated = await ${collectionName}.update(q => q.where(mapToQueryCondition(params)), {`,
          '  data(item) {',
          updateLogic,
          '  },',
          '});',
          'return updated ? HttpResponse.json(updated as ' +
            typeName +
            ') : new HttpResponse(null, { status: 404 });',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else if (handler.requestSchema === handler.responseSchema) {
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          'return HttpResponse.json(body);',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else {
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `return HttpResponse.json(create${typeName}({ ...body, ...params }));`,
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      }
    } else if (handler.method === 'delete') {
      // DELETE item
      genericArgs = `<${pathParamsType}>`;
      if (useCollection && collectionName && hasParams) {
        const lines = [
          delayLine && 'await delay();',
          `await ${collectionName}.delete(q => q.where(mapToQueryCondition(params)));`,
          'return new HttpResponse(null, { status: 204 });',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      } else {
        const lines = [
          delayLine && 'await delay();',
          'return new HttpResponse(null, { status: 204 });',
        ].filter(Boolean);
        handlerBody = lines.join('\n');
      }
    } else {
      // Default fallback
      genericArgs = `<never, never, ${typeName}>`;
      const lines = [
        delayLine && 'await delay();',
        `return HttpResponse.json(create${typeName}());`,
      ].filter(Boolean);
      handlerBody = lines.join('\n');
    }
  }

  // Determine if request is used (POST, PUT, PATCH methods typically use request body)
  const needsRequest =
    handler.method === 'post' || handler.method === 'put' || handler.method === 'patch';

  // Check if params is actually used in the handler body
  const paramsUsed = handlerBody.includes('params');

  const signatureParams = [hasParams && paramsUsed && 'params', needsRequest && 'request']
    .filter(Boolean)
    .join(', ');

  const signature = signatureParams ? `async ({ ${signatureParams} })` : `async ()`;

  // Ensure handlerBody has proper indentation (2 spaces for each line)
  const indentedHandlerBody = handlerBody
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');

  return `export const ${handler.name} = http.${httpMethod}${genericArgs}("${fullUrl}", ${signature} => {
${indentedHandlerBody}
});`;
}
