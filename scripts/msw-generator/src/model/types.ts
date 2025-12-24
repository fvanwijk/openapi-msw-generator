import type { ResolvedConfig } from '../config/types.js';
import type { PathGroup } from '../parser/path-grouper.js';
import type { PathParam } from '../parser/types.js';

export interface GenerationModel {
  config: ResolvedConfig;
  pathGroups: PathGroupModel[];
  schemas: SchemaModelMap;
  files: {
    handlers: HandlerFileModel[];
    factories?: FactoriesFileModel;
    configs: ConfigFileModel[];
    schemas: SchemaFileModel;
    main: MainFileModel;
  };
}

export interface PathGroupModel extends PathGroup {
  handlers: HandlerModel[];
  needsMapToCollectionItem: boolean;
  needsMapToQueryCondition: boolean;
  pathParams: PathParam[];
  primarySchema?: string;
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
  format?: string;
  type?: string;
  tsType: string;
  properties?: Record<string, PropertyModel>;
  items?: SchemaModel;
  enumValues?: string[];
  dependencies: string[];
  usageCount: number;
  needsConfig: boolean;
}

export interface PropertyModel {
  name: string;
  type: string;
  format?: string; // e.g., 'date-time', 'binary', etc.
  ref?: string; // Schema reference name (e.g., 'Comment' for $ref: '#/components/schemas/Comment')
  isArray?: boolean; // True if property is an array (we do not support nested arrays)
  enum?: string[]; // Enum values if property is an enum
}

export type SchemaModelMap = Map<string, SchemaModel>;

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
  schema: SchemaModel; // Primary schema for this config
  imports: Import[];
  requestSchemas?: SchemaModel[]; // For mapper function
}

export interface FactoriesFileModel {
  fileName: string;
  filePath: string;
  imports: Import[];
  schemas: SchemaModel[];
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
