import { buildConfigFiles } from './buildConfigFiles.js';
import { buildFactoriesFile } from './buildFactoriesFile.js';
import { buildHandlerFiles } from './buildHandlerFiles.js';
import { buildMainFile } from './buildMainFile.js';
import { buildPathGroupModels } from './buildPathGroupModels.js';
import { buildSchemaFile } from './buildSchemaFile.js';
import { buildSchemaModels } from './buildSchemaModels.js';
import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { ParsedSchema } from '../../parser/types.js';
import type { GenerationModel } from '../types.js';

export function buildGenerationModel(
  config: ResolvedConfig,
  pathGroups: PathGroup[],
  schemas: Map<string, ParsedSchema>,
  analysis: SchemaAnalysis,
): GenerationModel {
  const schemaModels = buildSchemaModels(schemas, analysis);
  const pathGroupModels = buildPathGroupModels(pathGroups, schemaModels, config);
  const handlerFiles = buildHandlerFiles(pathGroupModels, schemaModels, config);
  const configFiles = buildConfigFiles(schemaModels, config, pathGroupModels);
  const factoriesFile = buildFactoriesFile(schemaModels, analysis, config);
  const schemaFile = buildSchemaFile(pathGroupModels, config);
  const mainFile = buildMainFile(handlerFiles, config);

  return {
    config,
    files: {
      configs: configFiles,
      factories: factoriesFile,
      handlers: handlerFiles,
      main: mainFile,
      schemas: schemaFile,
    },
    pathGroups: pathGroupModels,
    schemas: schemaModels,
  };
}
