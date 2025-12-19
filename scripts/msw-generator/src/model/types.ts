import type { ResolvedConfig } from '../config/types.js';
import type { PathGroup } from '../parser/path-grouper.js';
import type { PathParam } from '../parser/types.js';

export interface GenerationModel {
  config: ResolvedConfig;
  pathGroups: PathGroupModel[];
  schemas: SchemaModelMap;
  files: {
    handlers: HandlerFileModel[];
    configs: ConfigFileModel[];
    schemas: SchemaFileModel;
    main: MainFileModel;
  };
}

export interface PathGroupModel extends PathGroup {
  handlers: HandlerModel[];
  primarySchema?: string;
  pathParams: PathParam[];
  needsMapToQuery: boolean;
}

export interface HandlerModel {
  name: string;
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  mswPath: string;
  operationId?: string;
  responseSchema?: string;
  requestSchema?: string;
  isArray: boolean;
  pathParams: PathParam[];
  statusCode: string;
  useCollection: boolean;
}

export interface SchemaModel {
  name: string;
  type: 'object' | 'primitive' | 'binary' | 'array' | 'enum';
  tsType: string;
  properties?: Record<string, PropertyModel>;
  items?: SchemaModel;
  enumValues?: any[];
  dependencies: string[];
  usageCount: number;
  category: 'response' | 'request' | 'shared';
  needsConfig: boolean;
}

export interface PropertyModel {
  name: string;
  type: string | string[]; // e.g., 'string' or ['null', 'boolean']
  required: boolean;
  format?: string;
  ref?: string; // Schema reference name (e.g., 'Comment' for $ref: '#/components/schemas/Comment')
  isArray?: boolean; // True if property is an array
  items?: string; // Schema reference for array items
  itemsIsEnum?: boolean; // True if array items are enum type
  enum?: any[]; // Enum values if property is an enum
}

export interface SchemaModelMap extends Map<string, SchemaModel> {}

export interface Import {
  named?: string[];
  default?: string;
  from: string;
  isType?: boolean;
}

export interface HandlerFileModel {
  fileName: string;
  filePath: string;
  pathGroup: PathGroupModel;
  imports: Import[];
  collectionSchema?: string;
  collectionSchemaModel?: SchemaModel;
  handlers: HandlerModel[];
}

export interface ConfigFileModel {
  fileName: string;
  filePath: string;
  schema: SchemaModel;
  imports: Import[];
  inlineDependencies: SchemaModel[];
  sharedSchemas?: SchemaModel[]; // For shared.ts: multiple schemas in one file
}

export interface SchemaFileModel {
  fileName: string;
  filePath: string;
  schemas: string[];
  imports: Import[];
}

export interface MainFileModel {
  fileName: string;
  filePath: string;
  hasDelay: boolean;
  delayValue: boolean | number;
  handlerFiles: string[];
  imports: Import[];
}
