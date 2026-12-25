import { readFileSync } from 'fs';
import { resolve } from 'path';

import type {
  OpenAPISpec,
  ParseResult,
  ParsedHandler,
  ParsedSchema,
  PathParam,
  ReferenceObject,
  SchemaObject,
} from './types.js';
import { normalizeSchemaName } from '../utils/string-utils.js';

export function parseOpenAPISpec(path: string): OpenAPISpec {
  const resolvedPath = resolve(process.cwd(), path);
  const content = readFileSync(resolvedPath, 'utf-8');
  return JSON.parse(content) as OpenAPISpec;
}

export function parseOpenAPI(spec: OpenAPISpec): ParseResult {
  const handlers: ParsedHandler[] = [];
  const schemas = new Map<string, ParsedSchema>();

  // Extract all schemas from components
  if (spec.components?.schemas) {
    for (const [name, schema] of Object.entries(spec.components.schemas)) {
      const normalizedName = normalizeSchemaName(name);
      schemas.set(normalizedName, { name: normalizedName, schema: schema as SchemaObject });
    }
  }

  // Extract handlers from paths
  for (const [path, pathItem] of Object.entries(spec.paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;

    for (const method of methods) {
      const operation = pathItem[method];
      if (!operation) continue;

      // Extract path parameters
      const pathParams: PathParam[] = [];
      const allParams = [...(pathItem.parameters || []), ...(operation.parameters || [])];

      for (const param of allParams) {
        if (param.in === 'path') {
          const schema = param.schema as SchemaObject;
          const type = Array.isArray(schema?.type)
            ? schema.type.find((t) => t !== 'null')
            : schema?.type;
          pathParams.push({
            name: param.name,
            type: type || 'string',
          });
        }
      }

      // Extract request schema
      let requestSchema: string | undefined;
      if (operation.requestBody) {
        const content = operation.requestBody.content;
        const jsonContent = content['application/json'];
        if (jsonContent?.schema) {
          requestSchema = extractSchemaName(jsonContent.schema);
        }
      }

      // Extract response schema and status code
      let responseSchema: string | undefined;
      let isArray = false;
      let statusCode = '200';

      // Find successful response (2xx)
      for (const [code, response] of Object.entries(operation.responses)) {
        if (code.startsWith('2')) {
          statusCode = code;
          if (response.content) {
            const jsonContent = response.content['application/json'];
            if (jsonContent?.schema) {
              const schema = jsonContent.schema as SchemaObject;
              if (schema.type === 'array' && schema.items) {
                isArray = true;
                responseSchema = extractSchemaName(schema.items);
              } else {
                responseSchema = extractSchemaName(schema);
              }
            }
          }
          break;
        }
      }

      handlers.push({
        isArray,
        method,
        operationId: operation.operationId,
        path,
        pathParams,
        requestSchema,
        responseSchema,
        statusCode,
        tags: operation.tags,
      });
    }
  }

  return { handlers, schemas };
}

function extractSchemaName(schema: SchemaObject | ReferenceObject): string | undefined {
  if ('$ref' in schema && schema.$ref) {
    // Extract name from $ref like "#/components/schemas/User"
    const parts = schema.$ref.split('/');
    const name = parts[parts.length - 1];
    return normalizeSchemaName(name);
  }
  return undefined;
}
