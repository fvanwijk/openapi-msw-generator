export interface OpenAPISpec {
  openapi: string;
  info: any;
  servers?: Array<{ url: string }>;
  paths: Record<string, any>;
  components?: {
    schemas?: Record<string, any>;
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
