export interface OpenAPISpec {
  openapi: string;
  info: {
    title: string;
    version: string;
  };
  paths: Record<string, PathItem>;
  components?: {
    schemas?: Record<string, SchemaObject>;
  };
}

export interface PathItem {
  get?: OperationObject;
  post?: OperationObject;
  put?: OperationObject;
  patch?: OperationObject;
  delete?: OperationObject;
  parameters?: ParameterObject[];
}

export interface OperationObject {
  operationId?: string;
  tags?: string[];
  summary?: string;
  description?: string;
  parameters?: ParameterObject[];
  requestBody?: RequestBodyObject;
  responses: Record<string, ResponseObject>;
}

export interface ParameterObject {
  name: string;
  in: 'path' | 'query' | 'header' | 'cookie';
  required?: boolean;
  schema?: SchemaObject | ReferenceObject;
}

export interface RequestBodyObject {
  required?: boolean;
  content: Record<string, MediaTypeObject>;
}

export interface ResponseObject {
  description: string;
  content?: Record<string, MediaTypeObject>;
}

export interface MediaTypeObject {
  schema?: SchemaObject | ReferenceObject;
}

export interface SchemaObject {
  type?: string | string[];
  nullable?: boolean; // OpenAPI 3.0 alternative for a 'null' type
  format?: string;
  properties?: Record<string, SchemaObject | ReferenceObject>;
  items?: SchemaObject | ReferenceObject;
  required?: string[];
  enum?: string[];
  allOf?: (SchemaObject | ReferenceObject)[];
  oneOf?: (SchemaObject | ReferenceObject)[];
  anyOf?: (SchemaObject | ReferenceObject)[];
  $ref?: string;
}

export interface ReferenceObject {
  $ref: string;
}

export interface ParsedHandler {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  tags?: string[];
  operationId?: string;
  requestSchema?: string;
  responseSchema?: string;
  isArray: boolean;
  pathParams: PathParam[];
  statusCode: string;
}

export interface PathParam {
  name: string;
  type: string;
  parentSegment?: string; // Set when the param identifies a parent resource, e.g. 'posts'
}

export interface ParsedSchema {
  name: string;
  schema: SchemaObject;
}

export interface ParseResult {
  handlers: ParsedHandler[];
  schemas: Map<string, ParsedSchema>;
}
