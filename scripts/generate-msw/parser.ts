import type { OpenAPISpec, Handler } from "./types.js";

function extractSchemaFromRef(ref: string): string | null {
  const match = ref.match(/#\/components\/schemas\/(.+)$/);
  return match ? match[1] : null;
}

function getResponseSchema(operation: any): {
  schema: string | null;
  isArray: boolean;
  statusCode: string;
} {
  const responses = operation.responses || {};
  const statusCodes = Object.keys(responses).sort();

  if (statusCodes.length === 0) {
    return { schema: null, isArray: false, statusCode: "200" };
  }

  const firstStatus = statusCodes[0];
  const response = responses[firstStatus];

  if (!response) {
    return { schema: null, isArray: false, statusCode: firstStatus };
  }

  const content = response.content?.["application/json"];
  if (!content?.schema) {
    return { schema: null, isArray: false, statusCode: firstStatus };
  }

  const schema = content.schema;

  // Check if it's an array
  if (schema.type === "array" && schema.items?.$ref) {
    return {
      schema: extractSchemaFromRef(schema.items.$ref),
      isArray: true,
      statusCode: firstStatus,
    };
  }

  // Check if it's a direct schema reference
  if (schema.$ref) {
    return {
      schema: extractSchemaFromRef(schema.$ref),
      isArray: false,
      statusCode: firstStatus,
    };
  }

  return { schema: null, isArray: false, statusCode: firstStatus };
}

function getRequestSchema(operation: any): string | null {
  const requestBody = operation.requestBody;
  if (!requestBody) {
    return null;
  }

  const content = requestBody.content?.["application/json"];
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

export function parseOpenAPI(spec: OpenAPISpec): {
  handlers: Map<string, Handler[]>;
  schemas: Record<string, any>;
} {
  const handlersBySchema = new Map<string, Handler[]>();
  const schemas = spec.components?.schemas || {};

  const baseUrl = spec.servers?.[0]?.url || "";

  for (const [path, pathItem] of Object.entries(spec.paths)) {
    // Extract path-level parameters
    const pathLevelParams = pathItem.parameters || [];
    const pathParams: Array<{ name: string; type: string }> = pathLevelParams
      .filter((param: any) => param.in === "path")
      .map((param: any) => ({
        name: param.name,
        type:
          param.schema?.type === "number" || param.schema?.type === "integer"
            ? "number"
            : "string",
      }));

    for (const [method, operation] of Object.entries(pathItem)) {
      if (["get", "post", "put", "patch", "delete"].includes(method)) {
        const tags = operation.tags || ["default"];
        const tag = tags[0];
        const operationId = operation.operationId;
        const {
          schema: responseSchema,
          isArray,
          statusCode,
        } = getResponseSchema(operation);
        const requestSchema = getRequestSchema(operation);

        // Combine path-level and operation-level parameters
        const operationParams = operation.parameters || [];
        const combinedParams = [
          ...pathParams,
          ...operationParams
            .filter((param: any) => param.in === "path")
            .map((param: any) => ({
              name: param.name,
              type:
                param.schema?.type === "number" ||
                param.schema?.type === "integer"
                  ? "number"
                  : "string",
            })),
        ];

        const handler: Handler = {
          name: generateHandlerName(method, path, operationId),
          method,
          path,
          operationId,
          tag,
          responseSchema: responseSchema || undefined,
          requestSchema: requestSchema || undefined,
          isArray,
          pathParams: combinedParams.length > 0 ? combinedParams : undefined,
          statusCode,
        };

        // Group by schema name, falling back to tag if no response schema
        const groupKey = responseSchema || tag;
        if (!handlersBySchema.has(groupKey)) {
          handlersBySchema.set(groupKey, []);
        }
        handlersBySchema.get(groupKey)!.push(handler);
      }
    }
  }

  return { handlers: handlersBySchema, schemas };
}

function generateHandlerName(
  method: string,
  path: string,
  operationId?: string
): string {
  if (operationId) {
    return toCamelCase(operationId) + "Handler";
  }

  // Generate from path
  const cleanPath = path
    .replace(/\{[^}]+\}/g, "id")
    .replace(/^\//, "")
    .replace(/\//g, "-");
  return toCamelCase(`${method}-${cleanPath}`) + "Handler";
}

function toCamelCase(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
    .replace(/^./, (chr) => chr.toLowerCase());
}
