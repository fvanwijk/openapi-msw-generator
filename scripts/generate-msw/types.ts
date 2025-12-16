export interface OpenAPIParameter {
  name: string;
  in: string;
  schema?: {
    type?: string;
  };
}

export interface OpenAPIOperation {
  operationId?: string;
  tags?: string[];
  parameters?: OpenAPIParameter[];
  requestBody?: {
    content?: {
      "application/json"?: {
        schema?: OpenAPISchema;
      };
    };
  };
  responses?: Record<
    string,
    {
      content?: {
        "application/json"?: {
          schema?: OpenAPISchema;
        };
      };
    }
  >;
}

export interface OpenAPIPathItem {
  parameters?: OpenAPIParameter[];
  get?: OpenAPIOperation;
  post?: OpenAPIOperation;
  put?: OpenAPIOperation;
  patch?: OpenAPIOperation;
  delete?: OpenAPIOperation;
  [key: string]: unknown;
}

export interface OpenAPISchema {
  type?: string;
  properties?: Record<string, OpenAPISchema>;
  items?: OpenAPISchema;
  $ref?: string;
  enum?: unknown[];
  [key: string]: unknown;
}

export interface OpenAPISpec {
  openapi: string;
  info: Record<string, unknown>;
  servers?: Array<{ url: string }>;
  paths: Record<string, OpenAPIPathItem>;
  components?: {
    schemas?: Record<string, OpenAPISchema>;
  };
}

export interface Handler {
  name: string;
  method: string;
  path: string;
  operationId?: string;
  tag: string;
  responseSchema?: string;
  requestSchema?: string;
  isArray?: boolean;
  pathParams?: Array<{ name: string; type: string }>;
  statusCode: string;
}
