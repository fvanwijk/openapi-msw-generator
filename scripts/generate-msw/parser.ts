import type {
  Handler,
  OpenAPIOperation,
  OpenAPIParameter,
  OpenAPISchema,
  OpenAPISpec,
} from './types.js';

// TODO: duplicate of extractSchemaName in openapi-schema-extractor.ts
function extractSchemaFromRef(ref: string): string | null {
  const match = ref.match(/#\/components\/schemas\/(.+)$/);
  return match ? match[1] : null;
}

function getResponseSchema(operation: OpenAPIOperation): {
  schema: string | null;
  isArray: boolean;
  statusCode: string;
} {
  const responses = operation.responses || {};
  const statusCodes = Object.keys(responses).toSorted();

  if (statusCodes.length === 0) {
    return { isArray: false, schema: null, statusCode: '200' };
  }

  const firstStatus = statusCodes[0];
  const response = responses[firstStatus];

  if (!response) {
    return { isArray: false, schema: null, statusCode: firstStatus };
  }

  const content = response.content?.['application/json'];
  if (!content?.schema) {
    return { isArray: false, schema: null, statusCode: firstStatus };
  }

  const schema = content.schema;

  // Check if it's an array
  if (schema.type === 'array' && schema.items?.$ref) {
    return {
      isArray: true,
      schema: extractSchemaFromRef(schema.items.$ref),
      statusCode: firstStatus,
    };
  }

  // Check if it's a direct schema reference
  if (schema.$ref) {
    return {
      isArray: false,
      schema: extractSchemaFromRef(schema.$ref),
      statusCode: firstStatus,
    };
  }

  return { isArray: false, schema: null, statusCode: firstStatus };
}

function getRequestSchema(operation: OpenAPIOperation): string | null {
  const requestBody = operation.requestBody;
  if (!requestBody) {
    return null;
  }

  const content = requestBody.content?.['application/json'];
  if (!content?.schema) {
    return null;
  }

  const schema = content.schema;

  // Check if it's a direct schema reference
  if (schema.$ref) {
    return extractSchemaFromRef(schema.$ref);
  }

  return null;
}

export function getResourceGroupKey(path: string, method: string): string {
  // POST creates new resources, so it belongs to the collection path (without trailing param)
  // GET/PUT/PATCH/DELETE on /:id paths should be grouped with their collection
  // Sub-resources (paths with additional segments after the ID) stay separate

  // If path ends with a parameter like /:id or /{id}, and method is not POST,
  // group it with the collection path (remove the trailing parameter)
  const pathSegments = path.split('/').filter(Boolean);

  if (pathSegments.length === 0) return path;

  const lastSegment = pathSegments[pathSegments.length - 1];
  const isParameter =
    lastSegment.startsWith(':') || (lastSegment.startsWith('{') && lastSegment.endsWith('}'));

  if (isParameter && method !== 'post') {
    // Remove the trailing parameter to group with collection
    return '/' + pathSegments.slice(0, -1).join('/');
  }

  return path;
}

export function parseOpenAPI(spec: OpenAPISpec): {
  handlers: Map<string, Handler[]>;
  schemas: Record<string, OpenAPISchema>;
} {
  const handlersByPath = new Map<string, Handler[]>();
  const schemas = spec.components?.schemas || {};

  for (const [path, pathItem] of Object.entries(spec.paths)) {
    // Extract path-level parameters
    const pathLevelParams = pathItem.parameters || [];
    const pathParams: Array<{ name: string; type: string }> = pathLevelParams
      .filter((param: OpenAPIParameter) => param.in === 'path')
      .map((param: OpenAPIParameter) => ({
        name: param.name,
        type:
          param.schema?.type === 'number' || param.schema?.type === 'integer' ? 'number' : 'string',
      }));

    for (const [method, operation] of Object.entries(pathItem)) {
      if (
        ['get', 'post', 'put', 'patch', 'delete'].includes(method) &&
        operation &&
        typeof operation === 'object'
      ) {
        const typedOperation = operation as OpenAPIOperation;
        const tags = typedOperation.tags || ['default'];
        const tag = tags[0];
        const operationId = typedOperation.operationId;
        const { schema: responseSchema, isArray, statusCode } = getResponseSchema(typedOperation);
        const requestSchema = getRequestSchema(typedOperation);

        // Combine path-level and operation-level parameters
        const operationParams = typedOperation.parameters || [];
        const combinedParams = [
          ...pathParams,
          ...operationParams
            .filter((param: OpenAPIParameter) => param.in === 'path')
            .map((param: OpenAPIParameter) => ({
              name: param.name,
              type:
                param.schema?.type === 'number' || param.schema?.type === 'integer'
                  ? 'number'
                  : 'string',
            })),
        ];

        const handler: Handler = {
          isArray,
          method,
          name: generateHandlerName(method, path, operationId),
          operationId,
          path,
          pathParams: combinedParams.length > 0 ? combinedParams : undefined,
          requestSchema: requestSchema || undefined,
          responseSchema: responseSchema || undefined,
          statusCode,
          tag,
        };

        // Group by resource - POST goes to collection path, others with trailing params join their collection
        const groupKey = getResourceGroupKey(path, method);
        if (!handlersByPath.has(groupKey)) {
          handlersByPath.set(groupKey, []);
        }
        handlersByPath.get(groupKey)!.push(handler);
      }
    }
  }

  return { handlers: handlersByPath, schemas };
}

function generateHandlerName(method: string, path: string, operationId?: string): string {
  if (operationId) {
    return toCamelCase(operationId) + 'Handler';
  }

  // Generate from path
  const cleanPath = path
    .replace(/\{[^}]+\}/g, 'id')
    .replace(/^\//, '')
    .replace(/\//g, '-');
  return toCamelCase(`${method}-${cleanPath}`) + 'Handler';
}

function toCamelCase(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
    .replace(/^./, (chr) => chr.toLowerCase());
}
