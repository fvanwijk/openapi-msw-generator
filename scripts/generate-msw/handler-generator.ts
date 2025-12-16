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
    genericArgs = hasParams ? `<${pathParamsType}>` : '';
    if (handler.method === 'delete' && useCollection && collectionName && hasParams) {
      // DELETE with collection
      const lines = [
        delayLine && 'await delay();',
        `await ${collectionName}.delete(q => q.where(mapToQueryCondition(params)));`,
        `return new HttpResponse(null, { status: ${statusCode} });`,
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
      genericArgs = `<never, ${typeName}, ${typeName}>`;
      if (useCollection && collectionName) {
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `const created = await ${collectionName}.create(create${typeName}(body));`,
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
      const requestType = handler.method === 'patch' ? `Partial<${typeName}>` : typeName;
      genericArgs = `<${pathParamsType}, ${requestType}, ${typeName}>`;

      if (useCollection && collectionName) {
        const lines = [
          'const body = await request.json();',
          delayLine && 'await delay();',
          `const updated = await ${collectionName}.update(q => q.where(mapToQueryCondition(params)), {`,
          '  data(item) {',
          '    Object.assign(item, body);',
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
